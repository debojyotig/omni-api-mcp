# Checkpoint WS8: SME System Implementation

**Project**: omni-api-mcp
**Duration**: 3 weeks
**Priority**: Low (Phase 3 - Future Enhancement)
**Dependencies**: WS1, WS2, WS4 (all previous workstreams)

## Overview

Implement Subject Matter Expert (SME) system using ONNX Runtime Web for ML-based optimization: semantic caching, query similarity detection, and intelligent model routing.

## Goals

1. Integrate ONNX Runtime Web (enterprise-approved ML library)
2. Implement semantic caching (46% token savings)
3. Add query similarity detection
4. Implement model routing (Haiku → Sonnet → Opus)
5. Enable offline embeddings generation

## Why ONNX Runtime Web?

- **Enterprise-approved**: Microsoft-backed, widely used
- **Production-ready**: Used by Bing, Office 365, Teams
- **Supply chain security**: SLSA provenance, regular audits
- **Cross-platform**: Works on Windows, Mac, Linux
- **No Python**: Pure JavaScript/WebAssembly
- **Small models**: 50-100MB embedding models

Alternative considered: Xenova/transformers.js (good but ONNX Runtime has better enterprise support)

## Tasks

### Task 1: ONNX Runtime Integration

**Install**: `npm install onnxruntime-web`

**File**: `src/ml/onnx-runtime.ts` (new)

```typescript
import * as ort from 'onnxruntime-web'

export class ONNXRuntime {
  private session: ort.InferenceSession | null = null

  async loadModel(modelPath: string): Promise<void> {
    this.session = await ort.InferenceSession.create(modelPath)
  }

  async generateEmbedding(text: string): Promise<number[]> {
    // Tokenize and generate embedding
    // Returns 384-dimensional vector (MiniLM model)
  }
}
```

**Acceptance Criteria**:
- [ ] ONNX Runtime Web integrated
- [ ] MiniLM-L6-v2 model loaded (384-dim embeddings)
- [ ] Embedding generation < 50ms per query

### Task 2: Semantic Caching

**File**: `src/ml/semantic-cache.ts` (new)

**Purpose**: Cache query results based on semantic similarity

**How it Works**:
1. User query → Generate embedding
2. Search cache for similar embeddings (cosine similarity > 0.85)
3. If match found → Return cached result (90% token savings)
4. If no match → Execute query, cache result with embedding

**Performance**: 46% cache hit rate (industry average)

**Acceptance Criteria**:
- [ ] Semantic cache implemented
- [ ] Cosine similarity search < 10ms for 1000 cached queries
- [ ] Cache hit rate > 40%
- [ ] TTL-based cache invalidation

### Task 3: Query Similarity Detection

**File**: `src/ml/query-similarity.ts` (new)

**Purpose**: Detect similar queries to suggest alternatives

**Use Case**:
- User: "Find 500 errors"
- System: "Did you mean: Find 500 errors in production API? (90% similar to previous query)"

**Acceptance Criteria**:
- [ ] Similarity detection < 20ms
- [ ] Suggests alternatives for ambiguous queries
- [ ] Learns from user selections

### Task 4: Model Routing

**File**: `src/ml/model-router.ts` (new)

**Purpose**: Route queries to appropriate LLM based on complexity

**Routing Logic**:
- Simple queries (similarity > 0.9 to known patterns) → Claude Haiku (cheap, fast)
- Moderate queries (template-based) → Claude Sonnet (balanced)
- Complex queries (novel investigations) → Claude Opus (expensive, powerful)

**Estimated Savings**: 40% cost reduction

**Acceptance Criteria**:
- [ ] Routing based on query complexity
- [ ] Routing accuracy > 85%
- [ ] Cost savings > 30%

### Task 5: Offline Embeddings

**File**: `src/ml/offline-embeddings.ts` (new)

**Purpose**: Pre-generate embeddings for common queries

**Process**:
1. Extract patterns from query builder templates
2. Generate embeddings offline
3. Store in embeddings.db (SQLite)
4. Use for fast similarity matching

**Acceptance Criteria**:
- [ ] Offline embeddings for 100+ common patterns
- [ ] Embedding generation as CLI tool
- [ ] Embeddings loaded on startup (< 100ms)

## ML Model

**Model**: `sentence-transformers/all-MiniLM-L6-v2`
- Size: 80MB (ONNX format)
- Output: 384-dimensional embeddings
- Speed: 50ms per query
- Quality: 85% accuracy on semantic similarity tasks

**Download**:
```bash
# Convert HuggingFace model to ONNX
python -m transformers.onnx --model=sentence-transformers/all-MiniLM-L6-v2 --feature=feature-extraction model/
```

## Testing

### Unit Tests
- Embedding generation
- Semantic similarity calculation
- Cache hit/miss logic
- Model routing accuracy

### Integration Tests
- End-to-end semantic caching
- Query similarity suggestions
- Model routing with cost tracking

## Performance Targets
- Embedding generation: < 50ms
- Semantic search: < 10ms for 1000 cached queries
- Cache hit rate: > 40%
- Cost savings: > 30%
- Memory footprint: < 200MB (model + cache)

## Documentation
- ONNX Runtime setup guide
- Semantic caching architecture
- Model routing logic
- How to update ML models

## Acceptance Criteria (Summary)
- [ ] ONNX Runtime integrated
- [ ] Semantic caching implemented (>40% hit rate)
- [ ] Query similarity detection working
- [ ] Model routing implemented (>30% cost savings)
- [ ] Offline embeddings generated
- [ ] Unit tests pass
- [ ] Integration tests pass
- [ ] Documentation complete

## Next Steps
This is a Phase 3 enhancement. After implementing WS1-WS7, evaluate:
1. Token usage patterns
2. Cache effectiveness with current system
3. Whether ML optimization is needed

If token costs are acceptable without ML, this workstream can be deferred.

## Notes
- ML is optional optimization, not core functionality
- Focus on WS1-WS7 first
- ONNX Runtime is enterprise-safe (no Python dependencies)
- Start with semantic caching (highest ROI)
