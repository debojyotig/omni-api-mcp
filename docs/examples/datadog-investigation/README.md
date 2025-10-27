# DataDog Investigation Examples

> **Real-world investigation workflows** using the SME System
> **Version**: 1.0.0
> **Last Updated**: 2025-10-24

## Overview

This directory contains complete, real-world investigation workflows using the SME System with DataDog. Each guide walks through a realistic production scenario from detection to resolution.

## Investigation Guides

### 1. [Production Incident Investigation](01-production-incident.md)
**Scenario**: API service returning 500 errors in production

**What you'll learn**:
- Detect errors using SME suggestions
- Validate queries before execution
- Correlate errors across services
- Identify root cause with APM traces
- Generate incident reports

**Time to complete**: 15-20 minutes

---

### 2. [Debugging Slow API Responses](02-slow-api-debugging.md)
**Scenario**: API endpoint experiencing high latency

**What you'll learn**:
- Use SME to find slow requests
- Analyze performance patterns
- Identify database bottlenecks
- Compare performance across environments
- Generate performance reports

**Time to complete**: 20-25 minutes

---

### 3. [Tracking Deployment Issues](03-deployment-tracking.md)
**Scenario**: New deployment causing elevated error rates

**What you'll learn**:
- Monitor deployment health
- Compare pre/post deployment metrics
- Correlate deployment events with errors
- Identify problematic code changes
- Rollback decision workflow

**Time to complete**: 15-20 minutes

---

### 4. [Correlating Logs, Metrics, and Traces](04-correlation-workflow.md)
**Scenario**: Complex issue requiring cross-signal analysis

**What you'll learn**:
- Query multiple data sources
- Correlate findings using SME
- Build comprehensive timelines
- Identify cascading failures
- Generate executive summaries

**Time to complete**: 25-30 minutes

---

## Sample Scripts

### Investigation Automation
- [investigate-errors.ts](scripts/investigate-errors.ts) - Automated error investigation
- [performance-baseline.ts](scripts/performance-baseline.ts) - Performance baselining
- [deployment-monitor.ts](scripts/deployment-monitor.ts) - Deployment health monitoring
- [incident-report.ts](scripts/incident-report.ts) - Automated incident reporting

### Utility Scripts
- [query-builder.ts](scripts/query-builder.ts) - Interactive query builder
- [multi-service-check.ts](scripts/multi-service-check.ts) - Check multiple services
- [alert-validator.ts](scripts/alert-validator.ts) - Validate alert queries

## Quick Start

### Prerequisites

1. DataDog API credentials configured:
   ```bash
   export DATADOG_API_KEY="your-api-key"
   export DATADOG_APP_KEY="your-app-key"
   ```

2. omni-api-mcp server running:
   ```bash
   npm run build
   node dist/index.js
   ```

### Run an Investigation

```bash
# Clone the examples
cd docs/examples/datadog-investigation

# Run automated error investigation
npx tsx scripts/investigate-errors.ts --service api --time-range 1h

# Run performance baseline
npx tsx scripts/performance-baseline.ts --service checkout

# Monitor deployment
npx tsx scripts/deployment-monitor.ts --deployment v1.2.3
```

## Investigation Workflow Pattern

All investigations follow this pattern:

```
1. Detection
   ↓
   Use SME to suggest_query from symptoms

2. Validation
   ↓
   Use validate_query to ensure syntax

3. Execution
   ↓
   Call DataDog API with validated query

4. Analysis
   ↓
   Use explain_query to understand results

5. Correlation
   ↓
   Use multi-service queries to find patterns

6. Resolution
   ↓
   Generate report and action items
```

## Tips for Effective Investigation

### 1. Start Broad, Then Narrow

```typescript
// Start with broad query
const broad = await suggestTool.execute({
  service: 'datadog',
  intent: 'find all errors in last hour'
});

// Then narrow down
const specific = await suggestTool.execute({
  service: 'datadog',
  intent: 'find 500 errors in production API service'
});
```

### 2. Always Validate Queries

```typescript
// Before executing
const validation = await validateTool.execute({
  service: 'datadog',
  query: myQuery,
  queryType: 'apm'
});

if (!validation.valid) {
  console.log('Using corrected query:', validation.correctedQuery);
  myQuery = validation.correctedQuery;
}
```

### 3. Use Explanations for Documentation

```typescript
// Document what each query does
const explanation = await explainTool.execute({
  service: 'datadog',
  query: myQuery
});

console.log('Query purpose:', explanation.explanation.explanation);
console.log('Estimated volume:', explanation.explanation.estimated_volume);
```

### 4. Build Multi-Service Correlation

```typescript
// Query multiple services
const apiErrors = await callRestApi({...});
const dbPerformance = await callRestApi({...});

// Correlate results
const summary = await summarizeMultiApiResults({
  results: [
    { source: 'api-errors', response: apiErrors },
    { source: 'db-performance', response: dbPerformance }
  ],
  correlationKey: 'timestamp'
});
```

## Common Investigation Patterns

### Pattern 1: Error Spike Investigation

```typescript
// 1. Detect error spike
// 2. Identify affected services
// 3. Find common error patterns
// 4. Trace to root cause
// 5. Verify fix
```

**Guide**: [01-production-incident.md](01-production-incident.md)

---

### Pattern 2: Performance Degradation

```typescript
// 1. Identify slow endpoints
// 2. Analyze latency distribution
// 3. Find database bottlenecks
// 4. Compare with baseline
// 5. Optimize and verify
```

**Guide**: [02-slow-api-debugging.md](02-slow-api-debugging.md)

---

### Pattern 3: Deployment Validation

```typescript
// 1. Capture pre-deployment baseline
// 2. Monitor deployment rollout
// 3. Compare metrics post-deployment
// 4. Identify regressions
// 5. Make go/no-go decision
```

**Guide**: [03-deployment-tracking.md](03-deployment-tracking.md)

---

### Pattern 4: Cross-Service Analysis

```typescript
// 1. Query logs for errors
// 2. Query APM for traces
// 3. Query metrics for resource usage
// 4. Correlate across signals
// 5. Build timeline of events
```

**Guide**: [04-correlation-workflow.md](04-correlation-workflow.md)

## Reference

- [SME System API Reference](../../api/SME_SYSTEM.md)
- [SME Usage Examples](../sme-examples.md)
- [DataDog API Documentation](https://docs.datadoghq.com/api/latest/)
- [DataDog Query Language](https://docs.datadoghq.com/dashboards/querying/)

## Contributing

Found a useful investigation pattern? Add it to this collection!

1. Create a new markdown file: `05-your-pattern.md`
2. Follow the existing format
3. Include complete code examples
4. Add to the table of contents above

---

**Happy Investigating!** 🔍
