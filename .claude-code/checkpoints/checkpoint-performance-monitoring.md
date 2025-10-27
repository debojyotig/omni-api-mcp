# Checkpoint: Performance Monitoring & Documentation

**ID**: checkpoint-performance-monitoring
**Status**: Not Started
**Created**: 2025-01-26
**Dependencies**: None (current implementation is complete)

---

## Overview

Add performance monitoring and comprehensive documentation for the existing pattern learning and semantic search system. This checkpoint validates that the current approach (@ xenova/transformers + in-memory vectors) continues to meet performance targets as the dataset grows.

**Related Documents**:
- [Vector Database Strategy](../../omni-agent/.claude-code/research/vector-database-strategy.md)
- [Architectural Boundaries](../../omni-agent/.claude-code/research/architectural-boundaries.md)

---

## Context

### Decision: Keep Current Approach

After thorough analysis, the recommendation is to **KEEP** the current implementation:
- @xenova/transformers for embedding generation
- In-memory vector storage (Float32Array)
- Linear cosine similarity search
- SQLite for pattern metadata

**Rationale**:
- ✅ Performance excellent for current/projected usage (<10k patterns)
- ✅ Simple, reliable, no additional dependencies
- ✅ Bounded dataset (max 10k patterns with quality pruning)
- ✅ Memory footprint small (15MB at max capacity)

### What This Checkpoint Does

**NOT** changing the core implementation. Instead:
1. Add performance monitoring to track actual vs. expected performance
2. Document current architecture comprehensively
3. Validate assumptions about dataset size and search latency
4. Prepare for future scale if needed

---

## Objectives

1. ✅ Add performance instrumentation to pattern learning
2. ✅ Monitor search latency, memory usage, dataset size
3. ✅ Create performance dashboard (optional MCP tool)
4. ✅ Document current architecture
5. ✅ Validate performance assumptions
6. ✅ Set up alerts for performance degradation

---

## Tasks

### Task 1: Add Performance Instrumentation

#### Task 1.1: Instrument Embedding Generation

**File**: `src/engine/embedding-generator.ts`

**Add timing metrics**:
```typescript
export class EmbeddingGenerator {
  private pipeline: Pipeline | null = null;
  private metrics = {
    totalEmbeddings: 0,
    totalTimeMs: 0,
    avgTimeMs: 0
  };

  async generateEmbedding(text: string): Promise<Float32Array> {
    const startTime = performance.now();

    if (!this.pipeline) {
      console.log('[EmbeddingGenerator] Initializing pipeline (one-time operation)...');
      this.pipeline = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
    }

    const output = await this.pipeline(text, { pooling: 'mean', normalize: true });
    const embedding = output.data as Float32Array;

    const duration = performance.now() - startTime;
    this.metrics.totalEmbeddings++;
    this.metrics.totalTimeMs += duration;
    this.metrics.avgTimeMs = this.metrics.totalTimeMs / this.metrics.totalEmbeddings;

    if (duration > 200) {
      console.warn(`[EmbeddingGenerator] Slow embedding generation: ${duration.toFixed(2)}ms for text length ${text.length}`);
    }

    return embedding;
  }

  getMetrics() {
    return {
      ...this.metrics,
      modelLoaded: this.pipeline !== null
    };
  }
}
```

**Verification**:
- [ ] Timing tracked for all embeddings
- [ ] Average time calculated
- [ ] Warnings for slow operations (>200ms)
- [ ] Metrics accessible via getMetrics()

#### Task 1.2: Instrument Pattern Search

**File**: `src/engine/pattern-learning.ts`

**Add search performance tracking**:
```typescript
export class PatternLearningEngine {
  private searchMetrics = {
    totalSearches: 0,
    totalTimeMs: 0,
    avgTimeMs: 0,
    slowSearches: 0, // >100ms
    datasetSize: 0
  };

  async search(query: string, limit = 10): Promise<PatternSearchResult[]> {
    const startTime = performance.now();

    // Generate query embedding
    const embeddingStart = performance.now();
    const queryEmbedding = await this.embeddingGenerator.generateEmbedding(query);
    const embeddingTime = performance.now() - embeddingStart;

    // Search patterns
    const searchStart = performance.now();
    const results: PatternSearchResult[] = [];

    for (const [id, embedding] of this.embeddings) {
      const score = EmbeddingGenerator.cosineSimilarity(queryEmbedding, embedding);
      const pattern = this.getPattern(id);
      if (pattern) {
        results.push({ pattern, score });
      }
    }

    results.sort((a, b) => b.score - a.score);
    const topResults = results.slice(0, limit);
    const searchTime = performance.now() - searchStart;

    const totalTime = performance.now() - startTime;

    // Update metrics
    this.searchMetrics.totalSearches++;
    this.searchMetrics.totalTimeMs += totalTime;
    this.searchMetrics.avgTimeMs = this.searchMetrics.totalTimeMs / this.searchMetrics.totalSearches;
    this.searchMetrics.datasetSize = this.embeddings.size;

    if (totalTime > 100) {
      this.searchMetrics.slowSearches++;
      console.warn(`[PatternLearning] Slow search: ${totalTime.toFixed(2)}ms (embedding: ${embeddingTime.toFixed(2)}ms, search: ${searchTime.toFixed(2)}ms, dataset: ${this.embeddings.size})`);
    }

    console.log(`[PatternLearning] Search completed in ${totalTime.toFixed(2)}ms (${this.embeddings.size} patterns)`);

    return topResults;
  }

  getMetrics() {
    return {
      ...this.searchMetrics,
      currentDatasetSize: this.embeddings.size,
      maxDatasetSize: 10000,
      utilizationPercent: (this.embeddings.size / 10000) * 100
    };
  }
}
```

**Verification**:
- [ ] Search timing tracked (total, embedding, similarity computation)
- [ ] Dataset size tracked
- [ ] Slow searches logged (>100ms threshold)
- [ ] Metrics accessible

#### Task 1.3: Memory Usage Tracking

**File**: `src/engine/pattern-learning.ts`

**Add memory monitoring**:
```typescript
export class PatternLearningEngine {
  getMemoryUsage() {
    const embeddingsCount = this.embeddings.size;
    const embeddingDimension = 384;
    const bytesPerFloat = 4;

    const vectorMemoryMB = (embeddingsCount * embeddingDimension * bytesPerFloat) / (1024 * 1024);

    // Estimate SQLite memory (rough)
    const avgPatternSize = 1024; // bytes per pattern metadata
    const sqliteMemoryMB = (embeddingsCount * avgPatternSize) / (1024 * 1024);

    return {
      embeddingsCount,
      vectorMemoryMB: vectorMemoryMB.toFixed(2),
      sqliteMemoryMB: sqliteMemoryMB.toFixed(2),
      totalMemoryMB: (vectorMemoryMB + sqliteMemoryMB).toFixed(2),
      maxCapacityMB: ((10000 * embeddingDimension * bytesPerFloat) / (1024 * 1024)).toFixed(2)
    };
  }
}
```

**Verification**:
- [ ] Memory usage calculated accurately
- [ ] Broken down by component (vectors vs SQLite)
- [ ] Max capacity shown

---

### Task 2: Performance Dashboard (MCP Tool)

#### Task 2.1: Create Performance Tool

**File**: `src/tools/get-performance-stats.ts`

**Implementation**:
```typescript
import { Tool } from '@modelcontextprotocol/sdk/types.js';
import type { PatternLearningEngine } from '../engine/pattern-learning.js';
import type { EmbeddingGenerator } from '../engine/embedding-generator.js';

export const getPerformanceStatsTool: Tool = {
  name: 'mcp__omni-api__get_performance_stats',
  description: `Get performance statistics for the omni-api MCP server.

**WHEN TO USE:**
- Check system performance and health
- Monitor pattern learning efficiency
- Investigate slow searches
- Verify memory usage

**WHAT IT RETURNS:**
- Embedding generation metrics (avg time, total generated)
- Pattern search metrics (avg latency, slow searches)
- Memory usage (vectors, SQLite, total)
- Dataset statistics (size, utilization)

**EXAMPLE:**
{
  "include_details": true
}`,
  inputSchema: {
    type: 'object',
    properties: {
      include_details: {
        type: 'boolean',
        description: 'Include detailed breakdown of metrics (default: false)'
      }
    }
  }
};

export async function handleGetPerformanceStats(
  args: { include_details?: boolean },
  patternLearning: PatternLearningEngine,
  embeddingGen: EmbeddingGenerator
) {
  const embeddingMetrics = embeddingGen.getMetrics();
  const searchMetrics = patternLearning.getMetrics();
  const memoryUsage = patternLearning.getMemoryUsage();

  const stats = {
    timestamp: new Date().toISOString(),
    status: searchMetrics.avgTimeMs < 50 ? 'healthy' : searchMetrics.avgTimeMs < 100 ? 'warning' : 'degraded',

    embedding: {
      totalGenerated: embeddingMetrics.totalEmbeddings,
      avgTimeMs: parseFloat(embeddingMetrics.avgTimeMs.toFixed(2)),
      modelLoaded: embeddingMetrics.modelLoaded
    },

    search: {
      totalSearches: searchMetrics.totalSearches,
      avgTimeMs: parseFloat(searchMetrics.avgTimeMs.toFixed(2)),
      slowSearches: searchMetrics.slowSearches,
      slowSearchPercent: searchMetrics.totalSearches > 0
        ? parseFloat(((searchMetrics.slowSearches / searchMetrics.totalSearches) * 100).toFixed(2))
        : 0
    },

    dataset: {
      currentSize: searchMetrics.currentDatasetSize,
      maxSize: searchMetrics.maxDatasetSize,
      utilizationPercent: parseFloat(searchMetrics.utilizationPercent.toFixed(2))
    },

    memory: memoryUsage,

    performanceTargets: {
      avgSearchTimeMs: '<50ms (current), <200ms (at max capacity)',
      memoryUsage: '<15MB vectors, <5MB SQLite (at max capacity)',
      datasetSize: '<10,000 patterns (with quality pruning)'
    }
  };

  if (args.include_details) {
    return {
      success: true,
      stats,
      recommendations: generateRecommendations(stats)
    };
  }

  return {
    success: true,
    stats
  };
}

function generateRecommendations(stats: any): string[] {
  const recommendations: string[] = [];

  if (stats.search.avgTimeMs > 100) {
    recommendations.push('⚠️ Average search time exceeds 100ms. Consider enabling pattern pruning.');
  }

  if (stats.search.slowSearchPercent > 10) {
    recommendations.push('⚠️ High percentage of slow searches. Dataset may be approaching capacity.');
  }

  if (stats.dataset.utilizationPercent > 80) {
    recommendations.push('⚠️ Dataset approaching 80% capacity. Review quality scoring to prune low-value patterns.');
  }

  if (stats.dataset.utilizationPercent > 95) {
    recommendations.push('🔴 CRITICAL: Dataset at 95%+ capacity. Immediate pruning required.');
  }

  if (stats.embedding.avgTimeMs > 150) {
    recommendations.push('⚠️ Embedding generation slower than expected. Check system resources.');
  }

  if (recommendations.length === 0) {
    recommendations.push('✅ All performance metrics within normal range.');
  }

  return recommendations;
}
```

**Verification**:
- [ ] Tool registered in MCP server
- [ ] Returns comprehensive stats
- [ ] Recommendations generated
- [ ] Status reflects health (healthy/warning/degraded)

#### Task 2.2: Register Tool

**File**: `src/index.ts`

**Add to tool list**:
```typescript
import { getPerformanceStatsTool, handleGetPerformanceStats } from './tools/get-performance-stats.js';

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    // ... existing tools ...
    getPerformanceStatsTool
  ]
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  switch (name) {
    // ... existing cases ...
    case 'mcp__omni-api__get_performance_stats':
      return await handleGetPerformanceStats(args, patternLearning, embeddingGenerator);
  }
});
```

**Verification**:
- [ ] Tool listed in ListTools response
- [ ] Tool callable from omni-agent
- [ ] Returns expected metrics

---

### Task 3: Documentation

#### Task 3.1: Architecture Documentation

**File**: `docs/architecture/pattern-learning.md`

**Content**:
```markdown
# Pattern Learning Architecture

## Overview

The pattern learning system stores successful API call patterns and enables semantic search to help users discover proven approaches for API interactions.

## Components

### 1. Embedding Generation

**Technology**: @xenova/transformers (Xenova/all-MiniLM-L6-v2)
**Dimension**: 384
**Performance**: 50-100ms per embedding

Generates vector representations of API patterns for semantic similarity search.

### 2. Vector Storage

**Technology**: In-memory Float32Array
**Capacity**: 10,000 patterns (max)
**Memory**: 15MB at max capacity

Stores embeddings in memory for fast access. Linear search is efficient for <10k items.

### 3. Metadata Storage

**Technology**: SQLite (better-sqlite3)
**Tables**: patterns, pattern_usage, pattern_quality

Stores pattern details, usage statistics, and quality scores.

### 4. Search

**Algorithm**: Linear cosine similarity
**Performance**: <50ms (current usage), <200ms (max capacity)

Computes similarity between query embedding and all stored patterns.

## Performance Characteristics

| Dataset Size | Search Latency | Memory Usage |
|--------------|---------------|--------------|
| 100 patterns | <5ms | 150KB vectors |
| 500 patterns | 10-15ms | 750KB vectors |
| 1,000 patterns | 20-30ms | 1.5MB vectors |
| 10,000 patterns | 150-250ms | 15MB vectors |

## Design Decisions

### Why In-Memory Vectors?

**Advantages**:
- Simple implementation
- Fast for bounded datasets (<10k)
- No additional dependencies
- Reliable

**Trade-offs**:
- Not suitable for >10k patterns
- Requires loading all vectors on startup

**Verdict**: Optimal for our use case (bounded dataset)

### Why Linear Search?

**Advantages**:
- Simple, no index management
- Fast for <10k items
- No overhead

**Trade-offs**:
- O(n) complexity
- Slower than ANN for large datasets

**Verdict**: Linear search faster than LanceDB until ~250-500 items. At max capacity (10k), still acceptable (<200ms).

## Comparison with Alternatives

See [Vector Database Strategy](../../omni-agent/.claude-code/research/vector-database-strategy.md) for detailed analysis.

**Summary**: LanceDB not needed for omni-api-mcp's bounded dataset. Current approach optimal.

## Monitoring

Use `mcp__omni-api__get_performance_stats` tool to monitor:
- Search latency
- Dataset utilization
- Memory usage
- Embedding generation time

## Future Considerations

**When to reconsider architecture**:
- Pattern limit increased to >50,000
- Search latency complaints from users
- Memory usage becomes problematic

**Mitigation strategies**:
- Aggressive quality pruning (lower quality threshold)
- Separate "hot" (recent) vs "cold" (archived) patterns
- If truly needed, migrate to LanceDB (see strategy doc)
```

**Verification**:
- [ ] Documentation complete
- [ ] Architecture explained clearly
- [ ] Performance characteristics documented
- [ ] Design decisions justified

#### Task 3.2: Update Main README

**File**: `README.md`

**Add section**:
```markdown
## Performance

omni-api-mcp is designed for efficiency with bounded datasets:

- **Pattern Learning**: Up to 10,000 patterns with automatic quality pruning
- **Search Latency**: <50ms typical, <200ms at max capacity
- **Memory Usage**: ~15MB for vectors, ~5MB for SQLite (at max capacity)
- **Embedding Model**: 22MB (Xenova/all-MiniLM-L6-v2, downloaded once)

Monitor performance with:
```bash
# Use the performance stats tool from omni-agent or Claude Desktop
mcp__omni-api__get_performance_stats
```

See [Architecture Documentation](docs/architecture/pattern-learning.md) for details.
```

**Verification**:
- [ ] README updated
- [ ] Performance characteristics documented
- [ ] Monitoring instructions provided

---

### Task 4: Validation Tests

#### Task 4.1: Performance Benchmarks

**File**: `src/tests/performance.test.ts`

**Benchmark tests**:
```typescript
import { describe, it, expect } from 'vitest';
import { PatternLearningEngine } from '../engine/pattern-learning';
import { EmbeddingGenerator } from '../engine/embedding-generator';

describe('Performance Benchmarks', () => {
  it('should search 100 patterns in <5ms', async () => {
    const engine = new PatternLearningEngine();

    // Add 100 patterns
    for (let i = 0; i < 100; i++) {
      await engine.addPattern({
        name: `pattern_${i}`,
        description: `Test pattern ${i} for API calls`,
        // ... other fields
      });
    }

    const start = performance.now();
    await engine.search('API call pattern');
    const duration = performance.now() - start;

    expect(duration).toBeLessThan(5);
  });

  it('should search 1000 patterns in <30ms', async () => {
    const engine = new PatternLearningEngine();

    for (let i = 0; i < 1000; i++) {
      await engine.addPattern({
        name: `pattern_${i}`,
        description: `Test pattern ${i}`,
      });
    }

    const start = performance.now();
    await engine.search('test');
    const duration = performance.now() - start;

    expect(duration).toBeLessThan(30);
  });

  it('should search 10000 patterns in <200ms', async () => {
    const engine = new PatternLearningEngine();

    for (let i = 0; i < 10000; i++) {
      await engine.addPattern({
        name: `pattern_${i}`,
        description: `Test pattern ${i}`,
      });
    }

    const start = performance.now();
    await engine.search('test');
    const duration = performance.now() - start;

    expect(duration).toBeLessThan(200);
  });

  it('should use <15MB memory for 10000 patterns', () => {
    const engine = new PatternLearningEngine();
    const memoryUsage = engine.getMemoryUsage();

    expect(parseFloat(memoryUsage.vectorMemoryMB)).toBeLessThan(15);
  });
});
```

**Verification**:
- [ ] All benchmarks pass
- [ ] Performance within targets
- [ ] Memory usage acceptable

#### Task 4.2: Stress Tests

**File**: `src/tests/stress.test.ts`

```typescript
describe('Stress Tests', () => {
  it('should handle rapid searches without degradation', async () => {
    const engine = new PatternLearningEngine();

    // Add 1000 patterns
    for (let i = 0; i < 1000; i++) {
      await engine.addPattern({ /* ... */ });
    }

    // Run 100 searches
    const durations: number[] = [];
    for (let i = 0; i < 100; i++) {
      const start = performance.now();
      await engine.search(`query ${i}`);
      durations.push(performance.now() - start);
    }

    // Check no significant degradation
    const avgFirst10 = durations.slice(0, 10).reduce((a, b) => a + b) / 10;
    const avgLast10 = durations.slice(-10).reduce((a, b) => a + b) / 10;

    expect(avgLast10).toBeLessThan(avgFirst10 * 1.5); // <50% degradation
  });
});
```

**Verification**:
- [ ] Stress tests pass
- [ ] No memory leaks
- [ ] Performance stable under load

---

## Success Criteria

### Performance Validation

- [ ] Search latency <50ms for typical usage (100-500 patterns)
- [ ] Search latency <200ms at max capacity (10,000 patterns)
- [ ] Memory usage <20MB total
- [ ] No performance degradation over time

### Monitoring

- [ ] Performance metrics tracked and accessible
- [ ] MCP tool provides health status
- [ ] Warnings generated for slow searches
- [ ] Recommendations provided for optimization

### Documentation

- [ ] Architecture documented comprehensively
- [ ] Performance characteristics explained
- [ ] Design decisions justified
- [ ] README updated

---

## Non-Goals

**This checkpoint does NOT**:
- ❌ Migrate to LanceDB (not needed)
- ❌ Change core architecture (current is optimal)
- ❌ Add new features (monitoring only)
- ❌ Increase pattern capacity beyond 10k

---

## Integration with omni-agent

### Performance Tool Usage

omni-agent can call the performance tool to:
- Display server health in UI
- Alert user if MCP server performance degrades
- Show dataset utilization in settings

**Example in omni-agent**:
```typescript
// src/renderer/src/components/MCPStatus.tsx

const { data: mcpPerformance } = useQuery({
  queryKey: ['mcp-performance'],
  queryFn: async () => {
    return await window.api.mcp.callTool({
      name: 'mcp__omni-api__get_performance_stats',
      arguments: { include_details: true }
    });
  },
  refetchInterval: 60000 // Every minute
});

// Display in UI
{mcpPerformance?.stats.status === 'degraded' && (
  <Alert variant="warning">
    MCP Server performance degraded. Check dataset size.
  </Alert>
)}
```

---

## Rollback Plan

This checkpoint only adds monitoring (no architectural changes). Rollback is simple:

1. Remove performance tool
2. Remove metrics tracking code
3. No data migration needed
4. Core functionality unchanged

---

## Documentation Updates

### Files to Update

1. `README.md` - Add performance section
2. `docs/architecture/pattern-learning.md` - Create comprehensive doc
3. `docs/tools/` - Document performance tool
4. `CHANGELOG.md` - Note monitoring additions

---

## Next Steps

After completing this checkpoint:

1. **No immediate work needed** on omni-api-mcp architecture
2. Monitor performance metrics in production
3. If usage patterns change (e.g., >10k patterns requested), revisit vector database strategy
4. Focus shifts to omni-agent for conversation intelligence features

---

**Status**: Ready for implementation
**Estimated Duration**: 1-2 weeks
**Dependencies**: None (standalone monitoring additions)
**Related**: omni-agent checkpoint-vector-storage (adds LanceDB there, not here)
