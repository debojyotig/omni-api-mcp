# Checkpoint WS4: Enhanced Correlation Engine

**Project**: omni-api-mcp
**Duration**: 2 weeks
**Priority**: High
**Dependencies**: WS1 (Dataset Discovery), existing correlation tools

## Overview

Enhance the existing correlation engine (`summarize-results.ts`) to support time-window correlation, causal analysis, cross-service pattern detection, and confidence scoring for investigation workflows.

## Goals

1. Add time-window correlation (events within time window)
2. Implement causal analysis (A failure → B timeout)
3. Add cross-service pattern detection
4. Implement confidence scoring for correlations
5. Support incremental correlation (streaming results)

## Tasks

### Task 1: Time-Window Correlation

**File**: `src/tools/diagnostic/summarize-results.ts` (enhance existing)

**Add**:
```typescript
interface TimeWindowCorrelation {
  window: string  // "5 minutes", "1 hour"
  events: CorrelatedEvent[]
  confidence: number
}

interface CorrelatedEvent {
  timestamp: Date
  service: string
  eventType: string
  data: any
  correlatedWith: string[]  // IDs of correlated events
}
```

**Features**:
- Group events within time window (e.g., within 5 minutes)
- Detect temporal patterns (event A precedes event B by X minutes)
- Support custom time windows per investigation

**Acceptance Criteria**:
- [ ] Time-window correlation implemented
- [ ] Supports windows: 1min, 5min, 15min, 1hr, 24hr
- [ ] Detects temporal causality
- [ ] Returns events sorted by timestamp

### Task 2: Causal Analysis

**File**: `src/correlation/causal-analyzer.ts` (new)

**Purpose**: Detect causal relationships between events

**Implementation**:
```typescript
export class CausalAnalyzer {
  /**
   * Analyze causal relationships
   * Example: Deploy → Errors, API timeout → Downstream failures
   */
  analyze(events: CorrelatedEvent[]): CausalRelationship[] {
    const relationships: CausalRelationship[] = []

    // Sort by timestamp
    const sorted = events.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())

    // Detect patterns
    for (let i = 0; i < sorted.length - 1; i++) {
      const event = sorted[i]
      const following = sorted.slice(i + 1, i + 10)  // Next 10 events

      // Pattern: Deploy followed by errors
      if (event.eventType === 'deployment') {
        const errors = following.filter(e =>
          e.eventType === 'error' &&
          e.timestamp.getTime() - event.timestamp.getTime() < 30 * 60 * 1000  // 30 min
        )

        if (errors.length > 5) {
          relationships.push({
            cause: event,
            effects: errors,
            confidence: 0.8,
            pattern: 'deployment-induced-errors'
          })
        }
      }

      // Pattern: Service A timeout → Service B errors
      if (event.eventType === 'timeout') {
        const downstreamErrors = following.filter(e =>
          e.eventType === 'error' &&
          e.service !== event.service &&
          e.timestamp.getTime() - event.timestamp.getTime() < 5 * 60 * 1000  // 5 min
        )

        if (downstreamErrors.length > 0) {
          relationships.push({
            cause: event,
            effects: downstreamErrors,
            confidence: 0.7,
            pattern: 'cascading-failure'
          })
        }
      }
    }

    return relationships
  }
}
```

**Acceptance Criteria**:
- [ ] Detects deployment-induced errors
- [ ] Detects cascading failures
- [ ] Detects timeout-induced errors
- [ ] Confidence scores calculated
- [ ] Handles 1000+ events efficiently

### Task 3: Cross-Service Pattern Detection

**File**: `src/correlation/pattern-detector.ts` (new)

**Purpose**: Detect patterns across multiple services

**Patterns to Detect**:
1. **Synchronized failures**: Multiple services fail at same time
2. **Traffic spikes**: All services see traffic increase
3. **Gradual degradation**: Performance slowly degrades across services
4. **Service dependencies**: Service A always fails before Service B

**Implementation**:
```typescript
export class PatternDetector {
  detectSynchronizedFailures(events: CorrelatedEvent[]): Pattern[] {
    // Group by 1-minute buckets
    const buckets = this.groupByTimeBucket(events, 60000)  // 1 min

    const patterns: Pattern[] = []
    for (const [timestamp, bucketEvents] of buckets) {
      const services = new Set(bucketEvents.map(e => e.service))
      if (services.size >= 3 && bucketEvents.every(e => e.eventType === 'error')) {
        patterns.push({
          type: 'synchronized-failure',
          timestamp: new Date(parseInt(timestamp)),
          services: Array.from(services),
          confidence: 0.9
        })
      }
    }

    return patterns
  }

  detectServiceDependencies(events: CorrelatedEvent[]): ServiceDependency[] {
    // Analyze which services fail together
    const dependencies: ServiceDependency[] = []

    const failures = events.filter(e => e.eventType === 'error')
    const byService = this.groupByService(failures)

    for (const [serviceA, eventsA] of byService) {
      for (const [serviceB, eventsB] of byService) {
        if (serviceA === serviceB) continue

        // Check if A failures precede B failures
        let precedeCount = 0
        for (const eventA of eventsA) {
          const precedingB = eventsB.filter(eb =>
            eb.timestamp.getTime() > eventA.timestamp.getTime() &&
            eb.timestamp.getTime() - eventA.timestamp.getTime() < 5 * 60 * 1000
          )
          if (precedingB.length > 0) precedeCount++
        }

        if (precedeCount / eventsA.length > 0.7) {  // 70% correlation
          dependencies.push({
            upstream: serviceA,
            downstream: serviceB,
            confidence: precedeCount / eventsA.length
          })
        }
      }
    }

    return dependencies
  }
}
```

**Acceptance Criteria**:
- [ ] Detects synchronized failures
- [ ] Detects service dependencies
- [ ] Detects traffic spikes
- [ ] Confidence > 0.7 for valid patterns
- [ ] Handles 10+ services

### Task 4: Confidence Scoring

**File**: `src/correlation/confidence-scorer.ts` (new)

**Purpose**: Calculate confidence scores for correlations

**Scoring Factors**:
1. **Temporal proximity**: Closer events = higher confidence
2. **Frequency**: More occurrences = higher confidence
3. **Consistency**: Same pattern every time = higher confidence
4. **Service relationship**: Known dependencies = higher confidence

**Implementation**:
```typescript
export class ConfidenceScorer {
  score(correlation: Correlation): number {
    let score = 0

    // Factor 1: Temporal proximity (0-0.3)
    const timeGap = correlation.events[1].timestamp - correlation.events[0].timestamp
    if (timeGap < 60000) score += 0.3  // < 1 min
    else if (timeGap < 300000) score += 0.2  // < 5 min
    else if (timeGap < 1800000) score += 0.1  // < 30 min

    // Factor 2: Frequency (0-0.3)
    if (correlation.occurrences > 10) score += 0.3
    else if (correlation.occurrences > 5) score += 0.2
    else if (correlation.occurrences > 2) score += 0.1

    // Factor 3: Consistency (0-0.2)
    const consistency = correlation.occurrences / correlation.totalEvents
    score += consistency * 0.2

    // Factor 4: Service relationship (0-0.2)
    if (this.hasKnownDependency(correlation.services)) {
      score += 0.2
    }

    return Math.min(1.0, score)
  }

  private hasKnownDependency(services: string[]): boolean {
    // Check if services have known dependency relationship
    // This could come from service catalog
    return false  // MVP: not implemented
  }
}
```

**Acceptance Criteria**:
- [ ] Scores based on 4 factors
- [ ] Score range 0-1
- [ ] High scores (>0.8) for obvious correlations
- [ ] Low scores (<0.3) for spurious correlations

### Task 5: Streaming/Incremental Correlation

**File**: `src/correlation/streaming-correlator.ts` (new)

**Purpose**: Support incremental correlation as data arrives

**Use Case**: For investigations with many API calls, correlate results as they arrive instead of waiting for all results.

**Implementation**:
```typescript
export class StreamingCorrelator {
  private buffer: CorrelatedEvent[] = []
  private correlations: Correlation[] = []

  /**
   * Add new event and correlate with existing events
   */
  addEvent(event: CorrelatedEvent): Correlation[] {
    this.buffer.push(event)

    // Correlate with recent events (last 100)
    const recent = this.buffer.slice(-100)
    const newCorrelations = this.correlateWithRecent(event, recent)

    this.correlations.push(...newCorrelations)
    return newCorrelations
  }

  /**
   * Get all correlations found so far
   */
  getCorrelations(): Correlation[] {
    return this.correlations
  }

  private correlateWithRecent(event: CorrelatedEvent, recent: CorrelatedEvent[]): Correlation[] {
    // Find events within time window
    const window = 5 * 60 * 1000  // 5 min
    const withinWindow = recent.filter(e =>
      Math.abs(e.timestamp.getTime() - event.timestamp.getTime()) < window
    )

    // Detect correlations
    return this.detectCorrelations(event, withinWindow)
  }
}
```

**Acceptance Criteria**:
- [ ] Correlates events incrementally
- [ ] Memory efficient (buffer limit 100 events)
- [ ] Returns new correlations as found
- [ ] Works with templates/workflows

## Testing

### Unit Tests
- Time-window grouping
- Causal pattern detection
- Confidence scoring accuracy
- Streaming correlation

### Integration Tests
- End-to-end correlation with real data
- Multi-service correlation
- Performance with 1000+ events

## Performance Targets
- Correlation latency: < 500ms for 1000 events
- Memory footprint: < 50MB for 10k events
- Confidence calculation: < 10ms per correlation

## Documentation
- Correlation engine capabilities
- Supported patterns
- Confidence scoring methodology
- How to add custom patterns

## Acceptance Criteria (Summary)
- [ ] Time-window correlation implemented
- [ ] Causal analysis implemented
- [ ] Pattern detection implemented
- [ ] Confidence scoring implemented
- [ ] Streaming correlation implemented
- [ ] Unit tests pass (>90% coverage)
- [ ] Integration tests pass
- [ ] Documentation complete

## Next Workstream
After completing WS4:
- **WS3: Investigation Templates** - Uses correlation for template steps
- **WS6: Correlation & Synthesis** (omni-agent) - Integrates correlation results

## Notes
- Correlation is key to accurate investigations
- Start with simple patterns, add complexity iteratively
- Confidence scoring prevents false positives
- Streaming enables real-time investigation feedback
