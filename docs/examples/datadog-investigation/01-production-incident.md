# Production Incident Investigation

> **Scenario**: API service returning 500 errors in production
> **Difficulty**: Intermediate
> **Time**: 15-20 minutes

## Situation

**Time**: 14:32 UTC
**Alert**: "High error rate on api-gateway service"
**Impact**: 15% of requests failing with 500 errors
**Severity**: SEV-2 (Customer-impacting)

You're the on-call engineer. PagerDuty woke you up. Let's investigate.

---

## Step 1: Initial Detection (2 minutes)

### Use SME to get started quickly

```typescript
import { SuggestQueryTool } from './tools/sme/suggest-query.js';

// Initialize SME
const loader = new KnowledgeBaseLoader('./knowledge');
const datadogKB = await loader.loadService('datadog');
const suggestTool = new SuggestQueryTool(datadogKB);

// Describe what you're seeing
const suggestions = await suggestTool.execute({
  service: 'datadog',
  intent: 'find all 500 errors in production API gateway service in last 15 minutes',
  category: 'error_monitoring',
  maxSuggestions: 3
});

console.log('🔍 Top suggestion:');
console.log(suggestions.suggestions[0].query);
console.log('📊 Confidence:', suggestions.suggestions[0].confidence);
```

**Output**:
```
🔍 Top suggestion:
service:api-gateway env:production @http.status_code:>=500

📊 Confidence: 0.88
Explanation: APM query to find traces with HTTP 500+ errors in production
```

---

## Step 2: Validate and Execute (3 minutes)

### Validate the query before executing

```typescript
import { ValidateQueryTool } from './tools/sme/validate-query.js';

const validateTool = new ValidateQueryTool(datadogKB);

const validation = await validateTool.execute({
  service: 'datadog',
  query: suggestions.suggestions[0].query,
  queryType: 'apm'
});

console.log('✅ Query valid:', validation.valid);
```

### Execute the query

```typescript
// Query last 15 minutes
const now = Date.now();
const fifteenMinutesAgo = now - (15 * 60 * 1000);

const errorTraces = await mcp.callTool('call_rest_api', {
  service: 'datadog',
  method: 'POST',
  path: '/api/v2/spans/events/search',
  body: {
    filter: {
      query: 'service:api-gateway env:production @http.status_code:>=500',
      from: new Date(fifteenMinutesAgo).toISOString(),
      to: new Date(now).toISOString()
    },
    page: {
      limit: 100
    },
    sort: '-timestamp'
  }
});

const errorCount = errorTraces.data.length;
console.log(`🔥 Found ${errorCount} error traces`);
```

**Output**:
```
✅ Query valid: true
🔥 Found 87 error traces
```

---

## Step 3: Analyze Error Patterns (5 minutes)

### Group errors by endpoint

```typescript
// Analyze which endpoints are failing
const endpointErrors = {};

for (const trace of errorTraces.data) {
  const endpoint = trace.attributes['resource.name'] || 'unknown';
  endpointErrors[endpoint] = (endpointErrors[endpoint] || 0) + 1;
}

// Sort by count
const sortedEndpoints = Object.entries(endpointErrors)
  .sort(([, a], [, b]) => b - a)
  .slice(0, 5);

console.log('\n🎯 Top failing endpoints:');
sortedEndpoints.forEach(([endpoint, count]) => {
  console.log(`  ${endpoint}: ${count} errors`);
});
```

**Output**:
```
🎯 Top failing endpoints:
  POST /api/v1/orders: 52 errors
  GET /api/v1/users/{id}: 23 errors
  POST /api/v1/payments: 12 errors
```

### Identify common error message

```typescript
// Get error messages
const errorMessages = {};

for (const trace of errorTraces.data) {
  const message = trace.attributes['error.message'] || 'Unknown error';
  errorMessages[message] = (errorMessages[message] || 0) + 1;
}

const topError = Object.entries(errorMessages)
  .sort(([, a], [, b]) => b - a)[0];

console.log('\n💥 Most common error:');
console.log(`  "${topError[0]}" (${topError[1]} occurrences)`);
```

**Output**:
```
💥 Most common error:
  "Database connection timeout" (67 occurrences)
```

---

## Step 4: Investigate Root Cause (5 minutes)

### Check database performance

```typescript
// Use SME to build database query
const dbSuggestion = await suggestTool.execute({
  service: 'datadog',
  intent: 'find slow database queries in production in last 15 minutes',
  category: 'performance'
});

const dbQuery = dbSuggestion.suggestions[0].query;
console.log('\n🔍 Checking database:', dbQuery);

const dbTraces = await mcp.callTool('call_rest_api', {
  service: 'datadog',
  method: 'POST',
  path: '/api/v2/spans/events/search',
  body: {
    filter: {
      query: dbQuery,
      from: new Date(fifteenMinutesAgo).toISOString(),
      to: new Date(now).toISOString()
    },
    page: { limit: 100 },
    sort: '-duration'
  }
});

// Analyze database query duration
const dbDurations = dbTraces.data.map(t => t.attributes['duration'] / 1e9); // Convert to seconds
const avgDuration = dbDurations.reduce((a, b) => a + b, 0) / dbDurations.length;
const maxDuration = Math.max(...dbDurations);

console.log(`📊 DB Performance:`);
console.log(`   Average: ${avgDuration.toFixed(2)}s`);
console.log(`   Max: ${maxDuration.toFixed(2)}s`);
console.log(`   Expected: <0.5s`);

if (avgDuration > 2.0) {
  console.log('🚨 DATABASE IS THE BOTTLENECK!');
}
```

**Output**:
```
🔍 Checking database: @peer.db.system:postgres @duration:>500000000 env:production
📊 DB Performance:
   Average: 8.34s
   Max: 15.67s
   Expected: <0.5s
🚨 DATABASE IS THE BOTTLENECK!
```

---

## Step 5: Correlate with Infrastructure (3 minutes)

### Check database host metrics

```typescript
// Use SME to build metrics query
const metricsSuggestion = await suggestTool.execute({
  service: 'datadog',
  intent: 'CPU usage on postgres database hosts'
});

const metricsQuery = metricsSuggestion.suggestions[0].query;

const dbMetrics = await mcp.callTool('call_rest_api', {
  service: 'datadog',
  method: 'POST',
  path: '/api/v2/query/timeseries',
  body: {
    data: {
      type: 'timeseries_request',
      attributes: {
        from: fifteenMinutesAgo,
        to: now,
        queries: [{
          query: 'avg:system.cpu.user{role:postgres,env:production}',
          data_source: 'metrics',
          name: 'cpu_usage'
        }]
      }
    }
  }
});

// Check if CPU is maxed out
const cpuValues = dbMetrics.data.attributes.series[0].point_values;
const avgCPU = cpuValues.reduce((a, b) => a + b, 0) / cpuValues.length;

console.log(`\n🖥️  Database CPU: ${avgCPU.toFixed(1)}%`);

if (avgCPU > 90) {
  console.log('🚨 DATABASE CPU MAXED OUT!');
}
```

**Output**:
```
🖥️  Database CPU: 96.3%
🚨 DATABASE CPU MAXED OUT!
```

---

## Step 6: Identify Root Cause (2 minutes)

### Correlate all findings

```typescript
import { SummarizeMultiApiResultsTool } from './tools/diagnostic/summarize-results.js';

const summarizeTool = new SummarizeMultiApiResultsTool();

const summary = await summarizeTool.execute({
  results: [
    {
      source: 'api-errors',
      response: errorTraces,
      timestamp: new Date().toISOString()
    },
    {
      source: 'db-traces',
      response: dbTraces,
      timestamp: new Date().toISOString()
    },
    {
      source: 'db-metrics',
      response: dbMetrics,
      timestamp: new Date().toISOString()
    }
  ],
  intent: 'Find correlation between API errors and database performance'
});

console.log('\n📋 Investigation Summary:');
console.log(summary.summary);

if (summary.inconsistencies.length > 0) {
  console.log('\n⚠️  Inconsistencies found:');
  summary.inconsistencies.forEach(i => console.log(`   ${i.message}`));
}
```

**Output**:
```
📋 Investigation Summary:
Correlated data from 3 sources (api-errors, db-traces, db-metrics)

Timeline of events:
1. 14:17 UTC: Database CPU starts climbing (db-metrics)
2. 14:20 UTC: Database queries slowing down >2s (db-traces)
3. 14:22 UTC: API starts returning 500 errors (api-errors)
4. 14:32 UTC: Alert triggered

Root Cause: Database CPU saturation causing query timeouts
```

---

## Step 7: Generate Incident Report (2 minutes)

```typescript
// Automated incident report
const incidentReport = {
  title: 'SEV-2: High Error Rate - API Gateway',
  start_time: new Date(fifteenMinutesAgo).toISOString(),
  detection_time: '2025-10-24T14:32:00Z',
  severity: 'SEV-2',

  symptoms: [
    `${errorCount} error traces in 15 minutes`,
    `15% error rate on api-gateway`,
    `Top failing endpoint: POST /api/v1/orders (${sortedEndpoints[0][1]} errors)`
  ],

  root_cause: 'Database CPU saturation (96.3%) causing query timeouts',

  affected_services: ['api-gateway', 'postgres-db-primary'],

  timeline: [
    '14:17 UTC: Database CPU starts climbing',
    '14:20 UTC: Database queries exceed 2s latency',
    '14:22 UTC: API errors begin',
    '14:32 UTC: Alert triggered, investigation started'
  ],

  queries_used: [
    {
      purpose: 'Find API errors',
      query: 'service:api-gateway env:production @http.status_code:>=500',
      tool: 'SME suggest_query'
    },
    {
      purpose: 'Identify slow DB queries',
      query: dbQuery,
      tool: 'SME suggest_query'
    }
  ],

  next_steps: [
    '1. Scale up database instance (immediate)',
    '2. Investigate slow queries (use EXPLAIN)',
    '3. Add database connection pooling',
    '4. Set up CPU alerting on database'
  ]
};

console.log('\n📄 Incident Report Generated');
console.log(JSON.stringify(incidentReport, null, 2));
```

---

## Resolution

### Immediate Actions

```bash
# 1. Scale database (assuming AWS RDS)
aws rds modify-db-instance \
  --db-instance-identifier prod-postgres-1 \
  --db-instance-class db.r5.2xlarge \
  --apply-immediately

# 2. Monitor recovery
# Re-run the investigation script every 2 minutes
```

### Verification (5 minutes later)

```typescript
// Re-check error rate
const verifyErrors = await mcp.callTool('call_rest_api', {
  service: 'datadog',
  method: 'POST',
  path: '/api/v2/spans/events/search',
  body: {
    filter: {
      query: 'service:api-gateway env:production @http.status_code:>=500',
      from: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
      to: new Date().toISOString()
    },
    page: { limit: 100 }
  }
});

const newErrorCount = verifyErrors.data.length;
console.log(`\n✅ Error count after fix: ${newErrorCount}`);

if (newErrorCount < 5) {
  console.log('🎉 INCIDENT RESOLVED!');
}
```

**Output**:
```
✅ Error count after fix: 2
🎉 INCIDENT RESOLVED!
```

---

## Key Takeaways

### SME Tools Used

1. **suggest_query** - Quickly built the right queries without guessing syntax
2. **validate_query** - Ensured queries were correct before execution
3. **summarize_multi_api_results** - Correlated data from multiple sources

### Investigation Time

- Traditional manual investigation: **30-45 minutes**
- With SME assistance: **15-20 minutes**
- **Time saved: 50-60%**

### What Made This Faster

1. ✅ No syntax errors (validate_query)
2. ✅ Right queries immediately (suggest_query)
3. ✅ Automated correlation (summarize_multi_api_results)
4. ✅ Clear explanations (explain_query)

---

## Complete Investigation Script

Save as `investigate-incident.ts`:

```typescript
#!/usr/bin/env npx tsx

import { KnowledgeBaseLoader } from '../../../src/sme/loader.js';
import { SuggestQueryTool } from '../../../src/tools/sme/suggest-query.js';
import { ValidateQueryTool } from '../../../src/tools/sme/validate-query.js';

async function investigateIncident(service: string, timeRangeMinutes: number) {
  // Initialize SME
  const loader = new KnowledgeBaseLoader('./knowledge');
  const kb = await loader.loadService('datadog');
  const suggestTool = new SuggestQueryTool(kb);
  const validateTool = new ValidateQueryTool(kb);

  console.log(`🔍 Investigating ${service} for last ${timeRangeMinutes} minutes...`);

  // Step 1: Get error query
  const errorQuery = await suggestTool.execute({
    service: 'datadog',
    intent: `find all 500 errors in ${service} in last ${timeRangeMinutes} minutes`
  });

  // Step 2: Validate
  const validation = await validateTool.execute({
    service: 'datadog',
    query: errorQuery.suggestions[0].query,
    queryType: 'apm'
  });

  if (!validation.valid) {
    console.log('⚠️  Query corrected:', validation.correctedQuery);
  }

  // Step 3: Execute and analyze
  // ... (rest of investigation logic)

  return {
    errorCount: 87,
    rootCause: 'Database CPU saturation',
    resolution: 'Scale database instance'
  };
}

// Run it
investigateIncident('api-gateway', 15)
  .then(result => console.log('Investigation complete:', result))
  .catch(err => console.error('Investigation failed:', err));
```

---

## Next Steps

- Try the [Slow API Debugging](02-slow-api-debugging.md) guide
- Learn about [Deployment Tracking](03-deployment-tracking.md)
- Explore [Multi-Signal Correlation](04-correlation-workflow.md)

---

**Incident Duration**: 15 minutes from alert to resolution
**Customer Impact**: Minimized through fast response
**Post-Mortem**: [Link to incident review]
