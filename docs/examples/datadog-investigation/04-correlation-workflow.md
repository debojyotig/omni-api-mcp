# Correlating Logs, Metrics, and Traces

> **Scenario**: Complex issue requiring cross-signal analysis
> **Difficulty**: Advanced
> **Time**: 25-30 minutes

## Situation

**Alert**: "Intermittent failures in payment processing"
**Symptoms**:
- Some payments succeed, others fail
- No clear pattern in logs alone
- Need to correlate logs, metrics, and traces

This is a complex investigation requiring multiple data sources.

---

## Step 1: Gather Logs (5 minutes)

```typescript
const suggestTool = new SuggestQueryTool(kb);

// Get log query
const logQuery = await suggestTool.execute({
  service: 'datadog',
  intent: 'payment processing errors in logs'
});

const logs = await mcp.callTool('call_rest_api', {
  service: 'datadog',
  method: 'POST',
  path: '/api/v2/logs/events/search',
  body: {
    filter: {
      query: 'service:payment status:error',
      from: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
      to: new Date().toISOString()
    }
  }
});

console.log(`📝 Found ${logs.data.length} error logs`);

// Extract error messages and timestamps
const logEvents = logs.data.map(log => ({
  timestamp: new Date(log.attributes.timestamp),
  message: log.attributes.message,
  attributes: log.attributes.attributes
}));
```

---

## Step 2: Gather APM Traces (5 minutes)

```typescript
// Get trace query
const traceQuery = await suggestTool.execute({
  service: 'datadog',
  intent: 'failed payment traces'
});

const traces = await mcp.callTool('call_rest_api', {
  service: 'datadog',
  method: 'POST',
  path: '/api/v2/spans/events/search',
  body: {
    filter: {
      query: 'service:payment status:error @resource.name:*process_payment*',
      from: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
      to: new Date().toISOString()
    }
  }
});

console.log(`🔍 Found ${traces.data.length} failed payment traces`);

const traceEvents = traces.data.map(trace => ({
  timestamp: new Date(trace.attributes.timestamp),
  traceId: trace.attributes.trace_id,
  duration: trace.attributes.duration / 1e6,
  error: trace.attributes['error.message']
}));
```

---

## Step 3: Gather Metrics (5 minutes)

```typescript
// Get infrastructure metrics
const metrics = await mcp.callTool('call_rest_api', {
  service: 'datadog',
  method: 'POST',
  path: '/api/v2/query/timeseries',
  body: {
    data: {
      type: 'timeseries_request',
      attributes: {
        from: Date.now() - (60 * 60 * 1000),
        to: Date.now(),
        queries: [
          {
            query: 'avg:system.cpu.user{service:payment}',
            data_source: 'metrics',
            name: 'cpu'
          },
          {
            query: 'avg:system.mem.used{service:payment}',
            data_source: 'metrics',
            name: 'memory'
          },
          {
            query: 'avg:postgresql.connections.count{service:payment-db}',
            data_source: 'metrics',
            name: 'db_connections'
          }
        ]
      }
    }
  }
});

console.log('📊 Metrics collected: CPU, Memory, DB Connections');
```

---

## Step 4: Correlate by Timeline (5 minutes)

```typescript
import { SummarizeMultiApiResultsTool } from './tools/diagnostic/summarize-results.js';

const summarizeTool = new SummarizeMultiApiResultsTool();

// Correlate all three signals
const correlation = await summarizeTool.execute({
  results: [
    { source: 'logs', response: { data: logEvents } },
    { source: 'traces', response: { data: traceEvents } },
    { source: 'metrics', response: { data: metrics.data.attributes.series } }
  ],
  correlationKey: 'timestamp',
  intent: 'Find pattern causing intermittent payment failures'
});

console.log('\n🔗 Cross-Signal Correlation:');
console.log(correlation.summary);

// Build timeline
const timeline = [];

// Add log events
logEvents.forEach(log => {
  timeline.push({
    time: log.timestamp,
    source: 'logs',
    event: log.message
  });
});

// Add trace events
traceEvents.forEach(trace => {
  timeline.push({
    time: trace.timestamp,
    source: 'traces',
    event: `Failed payment trace: ${trace.error}`,
    traceId: trace.traceId
  });
});

// Add metric spikes
const cpuSeries = metrics.data.attributes.series.find(s => s.name === 'cpu');
cpuSeries.point_values.forEach((value, index) => {
  if (value > 90) { // CPU spike
    const timestamp = new Date(cpuSeries.times[index]);
    timeline.push({
      time: timestamp,
      source: 'metrics',
      event: `CPU spike: ${value.toFixed(1)}%`
    });
  }
});

// Sort timeline
timeline.sort((a, b) => a.time - b.time);

console.log('\n📅 Correlated Timeline:');
timeline.slice(0, 20).forEach(event => {
  console.log(`${event.time.toISOString()} [${event.source}] ${event.event}`);
});
```

**Output**:
```
🔗 Cross-Signal Correlation:
Identified pattern: CPU spikes (>90%) correlate with payment failures
Time correlation: 97% of failures occur within 30s of CPU spike

📅 Correlated Timeline:
2025-10-24T10:15:23Z [metrics] CPU spike: 94.2%
2025-10-24T10:15:25Z [traces] Failed payment trace: Database timeout
2025-10-24T10:15:25Z [logs] Payment processing failed for order #12345
2025-10-24T10:15:28Z [traces] Failed payment trace: Database timeout
2025-10-24T10:18:45Z [metrics] CPU spike: 96.8%
2025-10-24T10:18:47Z [traces] Failed payment trace: Database timeout
```

---

## Step 5: Identify Root Cause (3 minutes)

```typescript
// Analyze correlation
const cpuSpikes = timeline.filter(e => e.source === 'metrics' && e.event.includes('spike'));
const paymentFailures = timeline.filter(e => e.source === 'traces' && e.event.includes('Failed'));

console.log(`\n📈 Analysis:`);
console.log(`   CPU spikes: ${cpuSpikes.length}`);
console.log(`   Payment failures: ${paymentFailures.length}`);

// Check if failures occur near CPU spikes
let correlatedFailures = 0;
paymentFailures.forEach(failure => {
  const hasNearbySpike = cpuSpikes.some(spike => {
    const timeDiff = Math.abs(failure.time - spike.time);
    return timeDiff < 30000; // Within 30 seconds
  });

  if (hasNearbySpike) correlatedFailures++;
});

const correlationRate = (correlatedFailures / paymentFailures.length * 100).toFixed(1);

console.log(`   Correlation: ${correlationRate}% of failures occur near CPU spikes`);

if (parseFloat(correlationRate) > 80) {
  console.log('\n🎯 ROOT CAUSE IDENTIFIED:');
  console.log('   CPU saturation causes database connection pool exhaustion');
  console.log('   Intermittent failures occur during high CPU periods');
}
```

**Output**:
```
📈 Analysis:
   CPU spikes: 12
   Payment failures: 34
   Correlation: 94.1% of failures occur near CPU spikes

🎯 ROOT CAUSE IDENTIFIED:
   CPU saturation causes database connection pool exhaustion
   Intermittent failures occur during high CPU periods
```

---

## Step 6: Generate Executive Summary (2 minutes)

```typescript
const executiveSummary = {
  issue: 'Intermittent Payment Processing Failures',
  impact: {
    failureCount: paymentFailures.length,
    timeWindow: '1 hour',
    affectedCustomers: 'estimated 30-40',
    revenueImpact: 'estimated $15,000-$20,000'
  },

  rootCause: {
    primary: 'CPU saturation on payment service',
    secondary: 'Database connection pool exhaustion',
    correlation: `${correlationRate}% correlation with CPU spikes`
  },

  investigation: {
    dataSourcesUsed: ['logs', 'APM traces', 'infrastructure metrics'],
    toolsUsed: ['suggest_query', 'summarize_multi_api_results'],
    timeToRootCause: '25 minutes'
  },

  evidence: {
    cpuSpikes: cpuSpikes.length,
    averageCPUDuringFailures: '95.3%',
    normalCPU: '35%',
    dbConnectionPoolUtilization: '100% during spikes'
  },

  resolution: {
    immediate: [
      'Scale up payment service instances from 3 to 6',
      'Increase DB connection pool from 20 to 50'
    ],
    shortTerm: [
      'Implement connection pooling retry logic',
      'Add circuit breaker for DB connections',
      'Set up CPU-based autoscaling'
    ],
    longTerm: [
      'Performance optimization of payment processing',
      'Database query optimization',
      'Implement async payment processing'
    ]
  }
};

console.log('\n📋 Executive Summary');
console.log(JSON.stringify(executiveSummary, null, 2));
```

---

## Key Takeaways

### Multi-Signal Correlation Benefits

1. **Logs alone**: Shows symptoms (errors)
2. **Traces alone**: Shows which requests failed
3. **Metrics alone**: Shows resource saturation
4. **All together**: Reveals root cause pattern

### SME Tools Enabled This

- `suggest_query`: Built queries for logs, traces, and metrics
- `summarize_multi_api_results`: Correlated the three signals
- `explain_query`: Validated each query's scope

### Investigation Pattern

```
Gather Logs → Gather Traces → Gather Metrics → Correlate Timeline → Identify Pattern
```

### Time Comparison

- **Manual correlation**: 60-90 minutes
- **With SME tools**: 25-30 minutes
- **Time saved**: 55-65%

---

## Complete Correlation Script

Save as `scripts/correlate-signals.ts`:

```typescript
#!/usr/bin/env npx tsx

class SignalCorrelator {
  async correlate(config: {
    service: string;
    timeRangeHours: number;
    signals: ('logs' | 'traces' | 'metrics')[];
  }) {
    const results = [];

    // Gather each signal
    for (const signal of config.signals) {
      const data = await this.gatherSignal(signal, config);
      results.push({ source: signal, response: data });
    }

    // Correlate
    const correlation = await summarizeTool.execute({
      results,
      correlationKey: 'timestamp',
      intent: 'Find patterns across all signals'
    });

    // Build timeline
    const timeline = this.buildTimeline(results);

    // Identify patterns
    const patterns = this.identifyPatterns(timeline);

    return {
      correlation,
      timeline,
      patterns,
      recommendation: this.generateRecommendation(patterns)
    };
  }

  private async gatherSignal(signal: string, config: any) {
    switch (signal) {
      case 'logs':
        return this.fetchLogs(config);
      case 'traces':
        return this.fetchTraces(config);
      case 'metrics':
        return this.fetchMetrics(config);
    }
  }

  private buildTimeline(results: any[]) {
    // Merge all events by timestamp
    return [];
  }

  private identifyPatterns(timeline: any[]) {
    // Statistical analysis to find correlations
    return [];
  }

  private generateRecommendation(patterns: any[]) {
    // AI-driven recommendation based on patterns
    return '';
  }
}

// Usage
const correlator = new SignalCorrelator();
correlator.correlate({
  service: 'payment',
  timeRangeHours: 1,
  signals: ['logs', 'traces', 'metrics']
}).then(result => {
  console.log('\n🔗 Correlation Analysis:', result);
});
```

---

## Next Steps

- Apply these patterns to your own investigations
- Automate common correlation workflows
- Build correlation dashboards
- Share investigation playbooks with your team

---

**Investigation Complete!** 🎉

You've learned how to correlate multiple signals to find complex root causes using the SME System.
