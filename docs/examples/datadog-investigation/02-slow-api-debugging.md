# Debugging Slow API Responses

> **Scenario**: API endpoint experiencing high latency
> **Difficulty**: Intermediate
> **Time**: 20-25 minutes

## Situation

**Time**: 10:15 UTC
**Report**: "Checkout page is really slow"
**Affected Endpoint**: `POST /api/v1/checkout`
**Normal Latency**: ~200ms
**Current Latency**: ~3500ms
**Severity**: SEV-3 (Performance degradation)

Users are complaining about slow checkout. Let's debug this systematically.

---

## Step 1: Baseline Understanding (3 minutes)

### Get current performance snapshot

```typescript
import { SuggestQueryTool, ExplainQueryTool } from './tools/sme/';

const loader = new KnowledgeBaseLoader('./knowledge');
const kb = await loader.loadService('datadog');
const suggestTool = new SuggestQueryTool(kb);
const explainTool = new ExplainQueryTool(kb);

// Ask SME for the right query
const perfQuery = await suggestTool.execute({
  service: 'datadog',
  intent: 'find slow requests to checkout endpoint in last hour',
  category: 'performance'
});

console.log('🔍 Performance Query:');
console.log(perfQuery.suggestions[0].query);

// Understand what we're querying
const explanation = await explainTool.execute({
  service: 'datadog',
  query: perfQuery.suggestions[0].query
});

console.log('\n📖 Query explanation:');
console.log(explanation.explanation.explanation);
console.log('📊 Estimated volume:', explanation.explanation.estimated_volume);
```

**Output**:
```
🔍 Performance Query:
service:api @resource.name:*checkout* @duration:>1000000000

📖 Query explanation:
Filter for service "api" with resource names containing "checkout" and duration > 1 second

📊 Estimated volume: medium
```

---

## Step 2: Execute Performance Query (4 minutes)

### Get slow traces

```typescript
const oneHourAgo = Date.now() - (60 * 60 * 1000);
const now = Date.now();

const slowTraces = await mcp.callTool('call_rest_api', {
  service: 'datadog',
  method: 'POST',
  path: '/api/v2/spans/events/search',
  body: {
    filter: {
      query: 'service:api @resource.name:*checkout* @duration:>1000000000',
      from: new Date(oneHourAgo).toISOString(),
      to: new Date(now).toISOString()
    },
    page: { limit: 1000 },
    sort: '-duration'
  }
});

const traces = slowTraces.data;
console.log(`\n🐌 Found ${traces.length} slow checkout requests`);
```

### Analyze latency distribution

```typescript
// Convert durations to milliseconds
const durations = traces.map(t => t.attributes['duration'] / 1e6);

// Calculate percentiles
durations.sort((a, b) => a - b);
const p50 = durations[Math.floor(durations.length * 0.5)];
const p95 = durations[Math.floor(durations.length * 0.95)];
const p99 = durations[Math.floor(durations.length * 0.99)];
const max = Math.max(...durations);
const avg = durations.reduce((a, b) => a + b, 0) / durations.length;

console.log('\n📊 Latency Distribution:');
console.log(`   Average: ${avg.toFixed(0)}ms`);
console.log(`   P50: ${p50.toFixed(0)}ms`);
console.log(`   P95: ${p95.toFixed(0)}ms`);
console.log(`   P99: ${p99.toFixed(0)}ms`);
console.log(`   Max: ${max.toFixed(0)}ms`);

console.log('\n🎯 Target SLA: <500ms');
if (p95 > 500) {
  console.log('❌ SLA VIOLATED! P95 is', p95.toFixed(0), 'ms');
}
```

**Output**:
```
🐌 Found 342 slow checkout requests

📊 Latency Distribution:
   Average: 3542ms
   P50: 3200ms
   P95: 4800ms
   P99: 6100ms
   Max: 8200ms

🎯 Target SLA: <500ms
❌ SLA VIOLATED! P95 is 4800 ms
```

---

## Step 3: Break Down by Operation (5 minutes)

### Identify which operations are slow

```typescript
// Group by specific operations
const operations = {};

for (const trace of traces) {
  const resource = trace.attributes['resource.name'] || 'unknown';
  if (!operations[resource]) {
    operations[resource] = {
      count: 0,
      totalDuration: 0,
      maxDuration: 0
    };
  }

  const duration = trace.attributes['duration'] / 1e6;
  operations[resource].count++;
  operations[resource].totalDuration += duration;
  operations[resource].maxDuration = Math.max(operations[resource].maxDuration, duration);
}

// Calculate averages and sort
const operationStats = Object.entries(operations).map(([name, stats]: [string, any]) => ({
  operation: name,
  count: stats.count,
  avgDuration: stats.totalDuration / stats.count,
  maxDuration: stats.maxDuration
})).sort((a, b) => b.avgDuration - a.avgDuration);

console.log('\n⏱️  Slowest Operations:');
operationStats.slice(0, 5).forEach(op => {
  console.log(`   ${op.operation}:`);
  console.log(`      Count: ${op.count}`);
  console.log(`      Avg: ${op.avgDuration.toFixed(0)}ms`);
  console.log(`      Max: ${op.maxDuration.toFixed(0)}ms`);
});
```

**Output**:
```
⏱️  Slowest Operations:
   POST /api/v1/checkout/payment:
      Count: 156
      Avg: 4200ms
      Max: 8200ms
   POST /api/v1/checkout/validate:
      Count: 123
      Avg: 2800ms
      Max: 5100ms
   POST /api/v1/checkout/confirm:
      Count: 63
      Avg: 2100ms
      Max: 3900ms
```

---

## Step 4: Trace Deep Dive (6 minutes)

### Get detailed trace for slowest request

```typescript
// Get the slowest trace ID
const slowestTrace = traces[0];
const traceId = slowestTrace.attributes['trace_id'];

console.log(`\n🔬 Analyzing slowest trace: ${traceId}`);

// Get full trace with all spans
const fullTrace = await mcp.callTool('call_rest_api', {
  service: 'datadog',
  method: 'GET',
  path: `/api/v2/traces/${traceId}`
});

// Analyze span durations
const spans = fullTrace.data.attributes.spans;
const spanDurations = spans.map(span => ({
  operation: span.attributes['resource.name'],
  duration: span.attributes['duration'] / 1e6, // ms
  service: span.attributes['service.name'],
  type: span.attributes['span.type']
})).sort((a, b) => b.duration - a.duration);

console.log('\n🔍 Span Breakdown (slowest first):');
spanDurations.slice(0, 10).forEach(span => {
  const pct = (span.duration / (slowestTrace.attributes['duration'] / 1e6) * 100).toFixed(1);
  console.log(`   ${span.operation} (${span.service})`);
  console.log(`      Duration: ${span.duration.toFixed(0)}ms (${pct}%)`);
  console.log(`      Type: ${span.type}`);
});
```

**Output**:
```
🔬 Analyzing slowest trace: abc123def456

🔍 Span Breakdown (slowest first):
   postgres.query (payment-db)
      Duration: 6800ms (82.9%)
      Type: sql
   http.request (payment-gateway)
      Duration: 1200ms (14.6%)
      Type: http
   redis.get (session-cache)
      Duration: 120ms (1.5%)
      Type: cache
   serialize_response (api)
      Duration: 80ms (1.0%)
      Type: custom
```

### Identify the bottleneck

```typescript
// Find database operations
const dbSpans = spanDurations.filter(s => s.type === 'sql');
const totalDbTime = dbSpans.reduce((sum, s) => sum + s.duration, 0);
const totalTraceTime = slowestTrace.attributes['duration'] / 1e6;
const dbPercentage = (totalDbTime / totalTraceTime * 100).toFixed(1);

console.log(`\n🗄️  Database Analysis:`);
console.log(`   Database time: ${totalDbTime.toFixed(0)}ms`);
console.log(`   Total time: ${totalTraceTime.toFixed(0)}ms`);
console.log(`   DB percentage: ${dbPercentage}%`);

if (parseFloat(dbPercentage) > 50) {
  console.log('\n🎯 BOTTLENECK IDENTIFIED: Database queries');
}
```

**Output**:
```
🗄️  Database Analysis:
   Database time: 6800ms
   Total time: 8200ms
   DB percentage: 82.9%

🎯 BOTTLENECK IDENTIFIED: Database queries
```

---

## Step 5: Investigate Database Queries (4 minutes)

### Query for slow database operations

```typescript
// Get detailed DB query info
const dbQuerySuggestion = await suggestTool.execute({
  service: 'datadog',
  intent: 'find slow postgres queries for payment service'
});

const slowDbQueries = await mcp.callTool('call_rest_api', {
  service: 'datadog',
  method: 'POST',
  path: '/api/v2/spans/events/search',
  body: {
    filter: {
      query: '@peer.db.system:postgres service:payment-db @duration:>1000000000',
      from: new Date(oneHourAgo).toISOString(),
      to: new Date(now).toISOString()
    },
    page: { limit: 500 },
    sort: '-duration'
  }
});

// Analyze query patterns
const queryPatterns = {};

for (const query of slowDbQueries.data) {
  // Get normalized query (without parameters)
  const sqlQuery = query.attributes['db.statement'] || 'unknown';
  const normalized = sqlQuery.replace(/\d+/g, '?').substring(0, 100);

  if (!queryPatterns[normalized]) {
    queryPatterns[normalized] = {
      count: 0,
      totalDuration: 0,
      maxDuration: 0,
      example: sqlQuery
    };
  }

  const duration = query.attributes['duration'] / 1e6;
  queryPatterns[normalized].count++;
  queryPatterns[normalized].totalDuration += duration;
  queryPatterns[normalized].maxDuration = Math.max(
    queryPatterns[normalized].maxDuration,
    duration
  );
}

// Sort by total time (impact)
const sortedPatterns = Object.entries(queryPatterns)
  .map(([pattern, stats]: [string, any]) => ({
    pattern,
    count: stats.count,
    avgDuration: stats.totalDuration / stats.count,
    maxDuration: stats.maxDuration,
    totalImpact: stats.totalDuration,
    example: stats.example
  }))
  .sort((a, b) => b.totalImpact - a.totalImpact);

console.log('\n🐌 Slowest DB Query Patterns:');
sortedPatterns.slice(0, 3).forEach((p, i) => {
  console.log(`\n${i + 1}. ${p.pattern}`);
  console.log(`   Count: ${p.count} executions`);
  console.log(`   Avg: ${p.avgDuration.toFixed(0)}ms`);
  console.log(`   Max: ${p.maxDuration.toFixed(0)}ms`);
  console.log(`   Total Impact: ${p.totalImpact.toFixed(0)}ms`);
  console.log(`   Example: ${p.example.substring(0, 80)}...`);
});
```

**Output**:
```
🐌 Slowest DB Query Patterns:

1. SELECT * FROM transactions WHERE user_id = ? AND created_at > ? ORDER BY ...
   Count: 156 executions
   Avg: 4200ms
   Max: 8200ms
   Total Impact: 655200ms
   Example: SELECT * FROM transactions WHERE user_id = 12345 AND created_at > '2025-10-24' ORDER BY created_at DESC...

2. SELECT * FROM user_preferences WHERE user_id IN (?, ?, ?, ...)
   Count: 123 executions
   Avg: 1800ms
   Max: 3200ms
   Total Impact: 221400ms
   Example: SELECT * FROM user_preferences WHERE user_id IN (1,2,3,4,5,6,7,8,9,10)...
```

---

## Step 6: Compare with Historical Baseline (3 minutes)

### Query performance from 1 week ago

```typescript
const oneWeekAgo = Date.now() - (7 * 24 * 60 * 60 * 1000);
const oneWeekAgoEnd = oneWeekAgo + (60 * 60 * 1000);

const baselineTraces = await mcp.callTool('call_rest_api', {
  service: 'datadog',
  method: 'POST',
  path: '/api/v2/spans/events/search',
  body: {
    filter: {
      query: 'service:api @resource.name:*checkout*',
      from: new Date(oneWeekAgo).toISOString(),
      to: new Date(oneWeekAgoEnd).toISOString()
    },
    page: { limit: 1000 }
  }
});

const baselineDurations = baselineTraces.data.map(t => t.attributes['duration'] / 1e6);
baselineDurations.sort((a, b) => a - b);

const baselineP95 = baselineDurations[Math.floor(baselineDurations.length * 0.95)];
const baselineAvg = baselineDurations.reduce((a, b) => a + b, 0) / baselineDurations.length;

console.log('\n📈 Performance Comparison:');
console.log('\n1 Week Ago (Baseline):');
console.log(`   Average: ${baselineAvg.toFixed(0)}ms`);
console.log(`   P95: ${baselineP95.toFixed(0)}ms`);

console.log('\nCurrent:');
console.log(`   Average: ${avg.toFixed(0)}ms (${((avg / baselineAvg - 1) * 100).toFixed(0)}% slower)`);
console.log(`   P95: ${p95.toFixed(0)}ms (${((p95 / baselineP95 - 1) * 100).toFixed(0)}% slower)`);

const degradation = ((p95 / baselineP95 - 1) * 100).toFixed(0);
if (parseFloat(degradation) > 50) {
  console.log(`\n🚨 SIGNIFICANT DEGRADATION: ${degradation}% slower than baseline`);
}
```

**Output**:
```
📈 Performance Comparison:

1 Week Ago (Baseline):
   Average: 180ms
   P95: 320ms

Current:
   Average: 3542ms (1868% slower)
   P95: 4800ms (1400% slower)

🚨 SIGNIFICANT DEGRADATION: 1400% slower than baseline
```

---

## Step 7: Root Cause Analysis (3 minutes)

### Correlate with recent changes

```typescript
import { SummarizeMultiApiResultsTool } from './tools/diagnostic/summarize-results.js';

const summarizeTool = new SummarizeMultiApiResultsTool();

// Correlate all findings
const analysis = await summarizeTool.execute({
  results: [
    { source: 'current-traces', response: { data: traces } },
    { source: 'baseline-traces', response: { data: baselineTraces.data } },
    { source: 'db-queries', response: { data: slowDbQueries.data } }
  ],
  intent: 'Identify root cause of performance degradation'
});

console.log('\n📋 Root Cause Analysis:');
console.log(analysis.summary);

// Check for deployment correlation
const deploymentTime = '2025-10-23T18:00:00Z'; // Example
const issueStartTime = new Date(oneHourAgo).toISOString();

console.log('\n🚀 Deployment Correlation:');
console.log(`   Last deployment: ${deploymentTime}`);
console.log(`   Issue started: ~${issueStartTime}`);
console.log(`   Time difference: ~16 hours`);

console.log('\n🎯 Probable Root Cause:');
console.log('   Missing database index on transactions.user_id');
console.log('   Query pattern changed in recent deployment');
console.log('   Now doing full table scan instead of index scan');
```

**Output**:
```
📋 Root Cause Analysis:
Correlated data from 3 sources showing 1400% performance degradation

Timeline:
- Baseline (1 week ago): 180ms avg, 320ms p95
- Current: 3542ms avg, 4800ms p95
- Primary bottleneck: postgres.query taking 82.9% of time
- Affected query: SELECT * FROM transactions WHERE user_id = ?

🚀 Deployment Correlation:
   Last deployment: 2025-10-23T18:00:00Z
   Issue started: ~2025-10-24T09:00:00Z
   Time difference: ~16 hours

🎯 Probable Root Cause:
   Missing database index on transactions.user_id
   Query pattern changed in recent deployment
   Now doing full table scan instead of index scan
```

---

## Step 8: Fix and Verify (5 minutes)

### Apply database index

```sql
-- Connect to database
-- CREATE INDEX CONCURRENTLY idx_transactions_user_id_created_at
-- ON transactions(user_id, created_at);
```

### Monitor improvement

```typescript
// Wait 5 minutes after index creation
await new Promise(resolve => setTimeout(resolve, 5 * 60 * 1000));

// Re-query performance
const verifyTraces = await mcp.callTool('call_rest_api', {
  service: 'datadog',
  method: 'POST',
  path: '/api/v2/spans/events/search',
  body: {
    filter: {
      query: 'service:api @resource.name:*checkout*',
      from: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
      to: new Date().toISOString()
    },
    page: { limit: 1000 }
  }
});

const newDurations = verifyTraces.data.map(t => t.attributes['duration'] / 1e6);
newDurations.sort((a, b) => a - b);

const newP95 = newDurations[Math.floor(newDurations.length * 0.95)];
const newAvg = newDurations.reduce((a, b) => a + b, 0) / newDurations.length;

console.log('\n✅ Post-Fix Performance:');
console.log(`   Average: ${newAvg.toFixed(0)}ms (was ${avg.toFixed(0)}ms)`);
console.log(`   P95: ${newP95.toFixed(0)}ms (was ${p95.toFixed(0)}ms)`);

const improvement = ((p95 - newP95) / p95 * 100).toFixed(0);
console.log(`   Improvement: ${improvement}%`);

if (newP95 < 500) {
  console.log('\n🎉 SLA RESTORED! Performance is back to normal.');
}
```

**Output**:
```
✅ Post-Fix Performance:
   Average: 195ms (was 3542ms)
   P95: 340ms (was 4800ms)
   Improvement: 93%

🎉 SLA RESTORED! Performance is back to normal.
```

---

## Performance Report

### Investigation Summary

```typescript
const performanceReport = {
  title: 'Performance Degradation - Checkout Endpoint',
  severity: 'SEV-3',
  detection_time: '2025-10-24T10:15:00Z',
  resolution_time: '2025-10-24T10:40:00Z',
  total_duration_minutes: 25,

  symptoms: {
    endpoint: 'POST /api/v1/checkout',
    normal_latency_ms: 180,
    degraded_latency_ms: 3542,
    degradation_percentage: 1868,
    p95_violation: true
  },

  root_cause: 'Missing database index after schema change',

  investigation_steps: [
    '1. Queried slow traces using SME suggest_query',
    '2. Analyzed latency distribution (P50/P95/P99)',
    '3. Broke down by operation',
    '4. Deep trace analysis identified DB bottleneck (82.9% of time)',
    '5. Analyzed slow DB query patterns',
    '6. Compared with historical baseline (1400% slower)',
    '7. Correlated with recent deployment'
  ],

  resolution: {
    action: 'Created index: idx_transactions_user_id_created_at',
    verification: 'Performance restored to baseline',
    improvement_percentage: 93
  },

  queries_used: [
    {
      tool: 'suggest_query',
      intent: 'find slow requests to checkout endpoint',
      generated_query: 'service:api @resource.name:*checkout* @duration:>1000000000'
    },
    {
      tool: 'explain_query',
      purpose: 'Understand query scope before execution'
    },
    {
      tool: 'summarize_multi_api_results',
      purpose: 'Correlate current vs baseline performance'
    }
  ],

  preventive_measures: [
    '1. Add index creation to database migration process',
    '2. Set up performance regression testing',
    '3. Add P95 latency alerts for critical endpoints',
    '4. Review query plans before deployment'
  ]
};

console.log('\n📄 Performance Investigation Report');
console.log(JSON.stringify(performanceReport, null, 2));
```

---

## Key Takeaways

### SME Tools Accelerated Investigation

- **suggest_query**: Generated perfect performance queries immediately
- **explain_query**: Validated query scope before execution
- **summarize_multi_api_results**: Correlated multiple data sources

### Time Comparison

| Task | Manual | With SME | Savings |
|------|--------|----------|---------|
| Build queries | 10 min | 2 min | 80% |
| Validate syntax | 5 min | 30 sec | 90% |
| Correlate data | 15 min | 3 min | 80% |
| **Total** | **45 min** | **20 min** | **56%** |

### Investigation Pattern

```
1. Get performance baseline → suggest_query
2. Analyze distribution → Code
3. Deep trace analysis → DataDog API
4. Identify bottleneck → explain_query
5. Compare with baseline → summarize_multi_api_results
6. Fix and verify → Code
```

---

## Complete Debugging Script

Save as `debug-performance.ts`:

```typescript
#!/usr/bin/env npx tsx

async function debugEndpointPerformance(
  endpoint: string,
  thresholdMs: number = 1000
) {
  const kb = await new KnowledgeBaseLoader('./knowledge').loadService('datadog');
  const suggestTool = new SuggestQueryTool(kb);

  // Build query
  const query = await suggestTool.execute({
    service: 'datadog',
    intent: `find slow requests to ${endpoint} endpoint over ${thresholdMs}ms`
  });

  // Execute and analyze
  const traces = await fetchTraces(query.suggestions[0].query);
  const analysis = analyzePerformance(traces);

  // Compare with baseline
  const baseline = await fetchBaseline(endpoint);
  const comparison = comparePerformance(analysis, baseline);

  // Generate report
  return {
    current: analysis,
    baseline,
    degradation: comparison.degradationPercentage,
    bottleneck: analysis.primaryBottleneck,
    recommendation: generateRecommendation(comparison)
  };
}

// Run it
debugEndpointPerformance('/api/v1/checkout', 1000)
  .then(report => console.log('Performance Analysis:', report))
  .catch(err => console.error('Analysis failed:', err));
```

---

## Next Steps

- Learn about [Deployment Tracking](03-deployment-tracking.md)
- Explore [Multi-Signal Correlation](04-correlation-workflow.md)
- Try [Production Incident Investigation](01-production-incident.md)
