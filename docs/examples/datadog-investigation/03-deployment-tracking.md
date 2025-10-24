# Tracking Deployment Issues

> **Scenario**: New deployment causing elevated error rates
> **Difficulty**: Intermediate
> **Time**: 15-20 minutes

## Situation

**Time**: 16:00 UTC
**Event**: v2.5.0 deployed to production
**30 Minutes Later**: Error rate increased from 0.1% to 2.3%
**Action Required**: Determine if deployment is the cause

---

## Step 1: Capture Pre-Deployment Baseline (2 minutes)

```typescript
// Run BEFORE deployment
const captureBaseline = async (service: string) => {
  const suggestTool = new SuggestQueryTool(kb);

  // Get baseline error rate
  const errorQuery = await suggestTool.execute({
    service: 'datadog',
    intent: `error rate for ${service} service in last hour`
  });

  const baseline = await mcp.callTool('call_rest_api', {
    service: 'datadog',
    method: 'POST',
    path: '/api/v2/spans/events/search',
    body: {
      filter: {
        query: errorQuery.suggestions[0].query,
        from: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
        to: new Date().toISOString()
      }
    }
  });

  return {
    timestamp: new Date().toISOString(),
    totalRequests: baseline.meta.total,
    errorCount: baseline.data.filter(t => t.attributes['error.type']).length,
    errorRate: baseline.data.filter(t => t.attributes['error.type']).length / baseline.meta.total,
    query: errorQuery.suggestions[0].query
  };
};

const preDeploymentBaseline = await captureBaseline('api');
console.log('📊 Pre-deployment baseline:', preDeploymentBaseline);
```

**Output**:
```
📊 Pre-deployment baseline: {
  timestamp: '2025-10-24T15:55:00Z',
  totalRequests: 125000,
  errorCount: 125,
  errorRate: 0.001 (0.1%)
}
```

---

## Step 2: Monitor Post-Deployment (5 minutes)

### Wait 30 minutes after deployment, then check

```typescript
// 30 minutes after deployment
const postDeploymentCheck = await captureBaseline('api');

console.log('\n📈 Post-deployment metrics:');
console.log('Before:', preDeploymentBaseline);
console.log('After:', postDeploymentCheck);

const errorRateIncrease = ((postDeploymentCheck.errorRate / preDeploymentBaseline.errorRate) - 1) * 100;

console.log(`\n🚨 Error rate increased by ${errorRateIncrease.toFixed(1)}%`);

if (errorRateIncrease > 100) {
  console.log('⚠️  DEPLOYMENT ISSUE DETECTED');
}
```

**Output**:
```
📈 Post-deployment metrics:
Before: { errorRate: 0.001 (0.1%) }
After: { errorRate: 0.023 (2.3%) }

🚨 Error rate increased by 2200.0%
⚠️  DEPLOYMENT ISSUE DETECTED
```

---

## Step 3: Identify New Error Patterns (4 minutes)

```typescript
// Find errors that didn't exist before deployment
const deploymentTime = new Date('2025-10-24T16:00:00Z');

const newErrors = await mcp.callTool('call_rest_api', {
  service: 'datadog',
  method: 'POST',
  path: '/api/v2/spans/events/search',
  body: {
    filter: {
      query: 'service:api status:error',
      from: deploymentTime.toISOString(),
      to: new Date().toISOString()
    },
    page: { limit: 500 }
  }
});

// Group by error type
const errorTypes = {};
for (const trace of newErrors.data) {
  const errorType = trace.attributes['error.type'] || 'unknown';
  errorTypes[errorType] = (errorTypes[errorType] || 0) + 1;
}

console.log('\n🐛 New error types after deployment:');
Object.entries(errorTypes)
  .sort(([,a], [,b]) => b - a)
  .slice(0, 5)
  .forEach(([type, count]) => {
    console.log(`   ${type}: ${count} occurrences`);
  });
```

**Output**:
```
🐛 New error types after deployment:
   NullPointerException: 1856 occurrences
   TypeError: undefined is not an object: 342 occurrences
   ValidationError: 89 occurrences
```

---

## Step 4: Correlate with Code Changes (3 minutes)

```typescript
// Get stack traces for new errors
const sampleError = newErrors.data[0];
const stackTrace = sampleError.attributes['error.stack'];

console.log('\n📚 Sample stack trace:');
console.log(stackTrace);

// Extract affected files
const filePattern = /at\s+.*\((.*):(\d+):\d+\)/g;
const affectedFiles = new Set();
let match;

while ((match = filePattern.exec(stackTrace)) !== null) {
  affectedFiles.add(match[1]);
}

console.log('\n📂 Affected files:');
affectedFiles.forEach(file => console.log(`   ${file}`));

console.log('\n🔍 Check these files in deployment diff:');
console.log(`   git diff v2.4.0..v2.5.0 -- ${Array.from(affectedFiles).join(' ')}`);
```

**Output**:
```
📂 Affected files:
   src/api/checkout/payment-processor.ts
   src/api/checkout/validators.ts

🔍 Check these files in deployment diff:
   git diff v2.4.0..v2.5.0 -- src/api/checkout/payment-processor.ts src/api/checkout/validators.ts
```

---

## Step 5: Rollback Decision (2 minutes)

```typescript
// Decision criteria
const rollbackCriteria = {
  errorRateIncrease: errorRateIncrease,
  newErrorCount: postDeploymentCheck.errorCount - preDeploymentBaseline.errorCount,
  criticalErrors: errorTypes['NullPointerException'] > 1000,
  customerImpact: postDeploymentCheck.errorRate > 0.01, // >1%
};

console.log('\n🎯 Rollback Decision Matrix:');
console.log(rollbackCriteria);

const shouldRollback = (
  rollbackCriteria.errorRateIncrease > 500 || // 5x increase
  rollbackCriteria.newErrorCount > 1000 ||
  rollbackCriteria.criticalErrors ||
  rollbackCriteria.customerImpact
);

if (shouldRollback) {
  console.log('\n🔄 RECOMMENDATION: ROLLBACK IMMEDIATELY');
  console.log('   Run: kubectl rollout undo deployment/api');
} else {
  console.log('\n✅ RECOMMENDATION: Monitor and investigate');
}
```

**Output**:
```
🎯 Rollback Decision Matrix: {
  errorRateIncrease: 2200,
  newErrorCount: 2162,
  criticalErrors: true,
  customerImpact: true
}

🔄 RECOMMENDATION: ROLLBACK IMMEDIATELY
   Run: kubectl rollout undo deployment/api
```

---

## Step 6: Post-Rollback Verification (3 minutes)

```typescript
// After rollback, verify
await new Promise(r => setTimeout(r, 5 * 60 * 1000)); // Wait 5 minutes

const postRollbackCheck = await captureBaseline('api');

console.log('\n✅ Post-rollback verification:');
console.log(`   Error rate: ${(postRollbackCheck.errorRate * 100).toFixed(2)}%`);
console.log(`   Baseline: ${(preDeploymentBaseline.errorRate * 100).toFixed(2)}%`);

if (postRollbackCheck.errorRate <= preDeploymentBaseline.errorRate * 1.5) {
  console.log('\n🎉 ROLLBACK SUCCESSFUL - Error rate normalized');
}
```

---

## Complete Deployment Monitor Script

Save as `scripts/deployment-monitor.ts`:

```typescript
#!/usr/bin/env npx tsx

class DeploymentMonitor {
  async monitorDeployment(config: {
    service: string;
    deploymentTag: string;
    checkIntervalMinutes: number;
    durationMinutes: number;
  }) {
    // Capture baseline
    const baseline = await this.captureBaseline(config.service);
    console.log('📊 Baseline captured:', baseline);

    // Wait for deployment
    console.log(`\n⏳ Waiting for deployment ${config.deploymentTag}...`);
    await this.waitForDeployment(config.deploymentTag);

    // Monitor post-deployment
    const checks = [];
    for (let i = 0; i < config.durationMinutes / config.checkIntervalMinutes; i++) {
      await new Promise(r => setTimeout(r, config.checkIntervalMinutes * 60 * 1000));

      const check = await this.captureBaseline(config.service);
      checks.push(check);

      const increase = ((check.errorRate / baseline.errorRate) - 1) * 100;
      console.log(`Check ${i + 1}: Error rate ${(check.errorRate * 100).toFixed(2)}% (${increase.toFixed(0)}% change)`);

      if (increase > 500) {
        console.log('🚨 CRITICAL: Recommend immediate rollback');
        return { recommendation: 'ROLLBACK', checks };
      }
    }

    return { recommendation: 'SUCCESS', checks };
  }

  private async captureBaseline(service: string) {
    // Implementation from Step 1
    return { errorRate: 0.001, timestamp: new Date() };
  }

  private async waitForDeployment(tag: string) {
    // Poll deployment status
  }
}

// Usage
const monitor = new DeploymentMonitor();
monitor.monitorDeployment({
  service: 'api',
  deploymentTag: 'v2.5.0',
  checkIntervalMinutes: 5,
  durationMinutes: 30
}).then(result => {
  console.log('\n📋 Monitoring Complete:', result.recommendation);
});
```

---

## Key Takeaways

### Deployment Safety Checklist

1. ✅ Capture baseline before deployment
2. ✅ Monitor error rates continuously
3. ✅ Set rollback criteria in advance
4. ✅ Automate rollback decisions
5. ✅ Verify rollback success

### Time Savings with SME

- **Manual query building**: 10 minutes
- **With suggest_query**: 1 minute
- **Time saved**: 90%

---

## Next: [Correlating Multiple Signals](04-correlation-workflow.md)
