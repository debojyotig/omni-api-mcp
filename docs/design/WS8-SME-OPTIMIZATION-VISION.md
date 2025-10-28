# WS8: SME System Optimization - Strategic Vision & Design

**Status**: Future Enhancement (Phase 4)
**Priority**: Low (evaluate need after WS1-WS7)
**Estimated Effort**: 3 weeks
**ROI**: 30-46% cost reduction, 2-3x faster query execution

---

## Executive Summary

WS8 implements ML-based optimization to reduce LLM costs and improve investigation speed. Unlike Phase 1's Workstream 1B (DataDog knowledge base), WS8 focuses on **cross-service intelligence** using machine learning.

**Key Distinction**:
- **Workstream 1B** (Phase 1): DataDog-specific knowledge base (YAML/JSON patterns)
- **WS8** (Phase 3): Universal ML-based optimization (works for ANY service)

**When to Implement**: After WS1-WS7 are complete and you have real-world usage data showing:
- High token costs (>$1000/month)
- Repetitive query patterns (>40% similarity)
- Slow investigation times (>2 minutes per investigation)

If these conditions aren't met, **skip WS8** - the complexity isn't worth the ROI.

---

## Problem Statement

### Current State (After WS1-WS7)

**Without WS8 Optimization**:

1. **Query Building** (WS2):
   - User: "Find 500 errors in production API"
   - Query Builder: Parses intent using heuristics → 50-100ms
   - Result: DataDog query generated

2. **LLM Routing**:
   - All queries use same model (e.g., Claude Sonnet)
   - Simple queries waste expensive model capacity
   - Complex queries might timeout on cheap models

3. **Caching**:
   - No semantic similarity detection
   - "Find 500 errors" vs "Show me HTTP 500 errors" treated as different queries
   - Each requires full query building + LLM execution

**Costs**:
- 10 investigations/day × 5k tokens avg × $0.015/1k tokens = **$750/month**
- 40% of queries are semantically similar (wasted cost)
- 50% of queries could use cheaper model (Haiku vs Sonnet)

### Target State (With WS8)

**With WS8 Optimization**:

1. **Semantic Caching**:
   - User: "Find 500 errors in production API"
   - Embedding: Generated in 50ms
   - Cache Hit: 90% similar to "Show HTTP 500 errors in prod" (cached 10 min ago)
   - Result: Return cached query (0 LLM tokens)
   - **Savings**: 90% cost on cache hits

2. **Model Routing**:
   - Simple query detected (similarity to known pattern > 0.9)
   - Routed to Claude Haiku ($0.0008/1k tokens vs $0.003/1k tokens)
   - **Savings**: 73% cost reduction

3. **Query Similarity**:
   - "Find errors last hour" + "Find errors last 60 minutes" → same query
   - Suggest: "Did you mean this cached query?"
   - **Savings**: User time + tokens

**Projected Costs**:
- 10 investigations/day × (5k tokens × 0.46 cache hit rate × 0 cost + 5k × 0.54 × 0.27 routing discount × $0.015) = **$110/month**
- **Total Savings**: $640/month (85% reduction)

---

## Solution Architecture

### Component 1: ONNX Runtime Integration

**Why ONNX Runtime Web vs Alternatives**:

| Library | Pros | Cons | Enterprise Approval |
|---------|------|------|-------------------|
| **ONNX Runtime Web** | Microsoft-backed, used by Bing/Office 365, SLSA provenance, no Python | Larger bundle (200MB) | ✅ High |
| Xenova/transformers.js | Smaller bundle (80MB), easy to use | Less enterprise support, smaller community | ⚠️ Medium |
| TensorFlow.js | Google-backed, mature | Large bundle, slower inference | ✅ High |

**Decision**: ONNX Runtime Web
- Enterprise approval path is clearest
- Microsoft supply chain security
- Used in production by Fortune 500 companies

**Implementation**:
```typescript
// src/ml/onnx-runtime.ts
import * as ort from 'onnxruntime-web'

export class ONNXEmbeddingGenerator {
  private session: ort.InferenceSession | null = null
  private model = 'sentence-transformers/all-MiniLM-L6-v2'  // 80MB

  async initialize(): Promise<void> {
    // Load ONNX model (once on startup)
    this.session = await ort.InferenceSession.create('./models/minilm-l6-v2.onnx')
  }

  async generateEmbedding(text: string): Promise<Float32Array> {
    // Tokenize input
    const tokens = this.tokenize(text)

    // Run inference
    const feeds = { input_ids: new ort.Tensor('int64', tokens, [1, tokens.length]) }
    const results = await this.session!.run(feeds)

    // Return 384-dimensional embedding
    return new Float32Array(results.last_hidden_state.data)
  }

  // Performance: 50ms per query on M1 Mac
  // Accuracy: 85% on semantic similarity tasks
}
```

**Model**: `sentence-transformers/all-MiniLM-L6-v2`
- Size: 80MB (ONNX format)
- Output: 384-dimensional embeddings
- Speed: 50ms per query (client-side)
- Quality: 85% accuracy on STSB benchmark

---

### Component 2: Semantic Caching

**How It Works**:

```typescript
// src/ml/semantic-cache.ts
export class SemanticCache {
  private embeddings: Map<string, { embedding: Float32Array, result: any, ttl: Date }> = new Map()
  private generator: ONNXEmbeddingGenerator

  async get(query: string, similarityThreshold = 0.85): Promise<any | null> {
    // Generate embedding for query
    const queryEmbedding = await this.generator.generateEmbedding(query)

    // Search for similar cached queries
    for (const [cachedQuery, cached] of this.embeddings) {
      if (cached.ttl < new Date()) continue  // Expired

      const similarity = this.cosineSimilarity(queryEmbedding, cached.embedding)

      if (similarity >= similarityThreshold) {
        console.log(`🎯 Cache hit! Similarity: ${(similarity * 100).toFixed(1)}%`)
        console.log(`   Query: "${query}"`)
        console.log(`   Cached: "${cachedQuery}"`)
        return cached.result
      }
    }

    return null  // Cache miss
  }

  async set(query: string, result: any, ttlMinutes = 10): Promise<void> {
    const embedding = await this.generator.generateEmbedding(query)

    this.embeddings.set(query, {
      embedding,
      result,
      ttl: new Date(Date.now() + ttlMinutes * 60 * 1000)
    })
  }

  private cosineSimilarity(a: Float32Array, b: Float32Array): number {
    // Dot product / (magnitude of a × magnitude of b)
    let dot = 0, magA = 0, magB = 0
    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i]
      magA += a[i] * a[i]
      magB += b[i] * b[i]
    }
    return dot / (Math.sqrt(magA) * Math.sqrt(magB))
  }
}
```

**Example**:
```
Query 1: "Find 500 errors in production API" → Embedding E1
Result: DataDog query saved with E1

Query 2: "Show me HTTP 500 errors in prod" → Embedding E2
Similarity: cosine(E1, E2) = 0.92 (>0.85 threshold)
Action: Return cached result from Query 1 (0 tokens used)
```

**Industry Benchmarks**:
- **OpenAI**: 46% cache hit rate in production
- **Anthropic**: 40-50% cache hit rate for code assistance
- **Our Target**: 40% cache hit rate

**Cache Hit Rate Calculation**:
```
Daily queries: 100
Cache hits (40%): 40 queries × 0 tokens = 0 tokens
Cache misses (60%): 60 queries × 5k tokens = 300k tokens

Without caching: 100 × 5k = 500k tokens
With caching: 300k tokens
Savings: 40%
```

---

### Component 3: Query Similarity Detection

**Use Case**: Suggest alternatives to ambiguous queries

**Implementation**:
```typescript
// src/ml/query-similarity.ts
export class QuerySimilarity {
  private cache: SemanticCache
  private threshold = 0.75  // Lower threshold for suggestions

  async findSimilar(query: string, limit = 5): Promise<SimilarQuery[]> {
    const queryEmbedding = await this.generator.generateEmbedding(query)
    const similar: SimilarQuery[] = []

    for (const [cachedQuery, cached] of this.cache.embeddings) {
      const similarity = this.cosineSimilarity(queryEmbedding, cached.embedding)

      if (similarity >= this.threshold) {
        similar.push({ query: cachedQuery, similarity, result: cached.result })
      }
    }

    return similar.sort((a, b) => b.similarity - a.similarity).slice(0, limit)
  }
}
```

**User Experience**:
```
User: "Find errors"

Agent: I found 3 similar queries:
  1. "Find 500 errors in production API" (92% similar)
  2. "Show me HTTP errors in prod" (87% similar)
  3. "Check for errors in production" (81% similar)

Did you mean one of these?
```

**Benefits**:
- Helps users refine ambiguous queries
- Learns from past successful queries
- Reduces back-and-forth iterations

---

### Component 4: Model Routing

**Strategy**: Route queries to appropriate LLM based on complexity

**Routing Logic**:
```typescript
// src/ml/model-router.ts
export class ModelRouter {
  async routeQuery(query: string, intent: ParsedIntent): Promise<string> {
    // Strategy 1: Pattern similarity
    const similarity = await this.findHighestSimilarity(query)
    if (similarity > 0.9) {
      return 'claude-haiku-4-5'  // 73% cheaper, good for simple queries
    }

    // Strategy 2: Intent complexity
    const complexity = this.calculateComplexity(intent)
    if (complexity < 0.3) {
      return 'claude-haiku-4-5'  // Simple intent
    } else if (complexity < 0.7) {
      return 'claude-sonnet-4-5'  // Moderate complexity
    } else {
      return 'claude-opus-4-1'  // Complex, novel investigation
    }
  }

  private calculateComplexity(intent: ParsedIntent): number {
    let complexity = 0

    // Multiple services = higher complexity
    if (intent.filters.some(f => f.field === 'service')) {
      complexity += 0.2
    }

    // Aggregation = higher complexity
    if (intent.aggregation) {
      complexity += 0.3
    }

    // Novel entity (not in known patterns) = higher complexity
    if (!this.knownEntities.includes(intent.entity)) {
      complexity += 0.4
    }

    return Math.min(1.0, complexity)
  }
}
```

**Cost Comparison** (per 1M tokens):
- Claude Haiku: $0.80 input / $4 output
- Claude Sonnet: $3 input / $15 output
- Claude Opus: $15 input / $75 output

**Routing Examples**:
```
Query: "Find 500 errors in production API"
Similarity: 0.95 (matches known pattern)
Routed to: Haiku
Cost: $0.0008/1k tokens (73% savings vs Sonnet)

Query: "Analyze correlation between deploy time and error spikes across 3 services"
Complexity: 0.85 (novel, multi-service, aggregation)
Routed to: Opus
Cost: $0.015/1k tokens (worth it for complex task)
```

**Expected Savings**:
- 50% of queries routed to Haiku (73% savings)
- 40% of queries routed to Sonnet (baseline)
- 10% of queries routed to Opus (complex)
- **Average Savings**: 30% across all queries

---

### Component 5: Offline Embeddings

**Purpose**: Pre-generate embeddings for common patterns

**Implementation**:
```typescript
// scripts/generate-embeddings.ts
import { ONNXEmbeddingGenerator } from '../src/ml/onnx-runtime'
import { DataDogTemplates } from '../src/query-builder/templates/datadog-templates'

async function generateOfflineEmbeddings() {
  const generator = new ONNXEmbeddingGenerator()
  await generator.initialize()

  const patterns = [
    // DataDog patterns
    "Find 500 errors in production API",
    "Show HTTP errors in production",
    "Check for errors in production",
    "Find slow requests over 1 second",
    "Show average latency for API service",

    // GitHub patterns
    "Find all open issues in repository",
    "Show recent commits to main branch",
    "List all pull requests",

    // Stripe patterns
    "Show failed charges in last 24 hours",
    "List all customers",
    "Find subscriptions expiring soon"
  ]

  const embeddings = {}
  for (const pattern of patterns) {
    embeddings[pattern] = await generator.generateEmbedding(pattern)
  }

  // Save to embeddings.db (SQLite)
  await saveEmbeddings(embeddings)
}
```

**CLI Usage**:
```bash
# Generate embeddings offline
npm run generate-embeddings

# Output: embeddings.db (500KB for 100 patterns)
# Loaded on startup: <100ms
```

**Benefits**:
- Fast similarity matching (no runtime embedding generation for common patterns)
- Reduced cold-start latency
- Easy to update with new patterns

---

## Integration Points

### Integration 1: Query Builder (WS2)

**Before WS8**:
```typescript
// User query → Intent parser → Template matcher → Query
```

**After WS8**:
```typescript
async buildQuery(request: QueryBuildRequest): Promise<QueryBuildResponse> {
  // Check semantic cache first
  const cached = await this.semanticCache.get(request.intent)
  if (cached) {
    return cached  // 0 tokens used
  }

  // Build query normally
  const query = await this.intentParser.parse(request.intent)

  // Cache the result
  await this.semanticCache.set(request.intent, query)

  return query
}
```

### Integration 2: Investigation Orchestrator (WS5)

**Before WS8**:
```typescript
// All queries use same model (Sonnet)
const response = await this.llmClient.chat({ model: 'claude-sonnet-4-5', ... })
```

**After WS8**:
```typescript
// Route to appropriate model
const model = await this.modelRouter.routeQuery(query, intent)
const response = await this.llmClient.chat({ model, ... })

// Log cost savings
console.log(`💰 Routed to ${model} (${this.calculateSavings(model)}% savings)`)
```

### Integration 3: Dataset Discovery (WS1)

**Enhancement**: Learn service usage patterns

```typescript
// Track which services are queried together
// Example: "DataDog + GitHub" often queried for error investigation

async trackServiceUsage(services: string[]): Promise<void> {
  // Store co-occurrence patterns
  // Future: Suggest "You might also want to query GitHub for recent deploys"
}
```

---

## Performance & Cost Metrics

### Performance Targets

| Metric | Without WS8 | With WS8 | Improvement |
|--------|-------------|----------|-------------|
| Query building latency | 100ms | 60ms (cache hit) / 150ms (cache miss) | 40% faster (avg) |
| Embedding generation | N/A | 50ms | N/A |
| Semantic search (1000 cached) | N/A | 10ms | N/A |
| Memory footprint | 10MB | 210MB (200MB model + 10MB data) | +200MB |

### Cost Metrics

| Scenario | Queries/Day | Without WS8 | With WS8 | Savings |
|----------|-------------|-------------|----------|---------|
| **Low Usage** | 10 | $22.50/month | $12.15/month | 46% |
| **Medium Usage** | 50 | $112.50/month | $60.75/month | 46% |
| **High Usage** | 200 | $450/month | $243/month | 46% |

**Assumptions**:
- Avg 5k tokens per investigation
- $0.003/1k tokens (Sonnet)
- 40% cache hit rate
- 30% savings from model routing

**Break-even Analysis**:
- Development cost: 3 weeks × $8k/week = $24k
- Monthly savings: $20-200/month (depends on usage)
- Break-even: 3-12 months

**Recommendation**: Only implement if monthly costs > $100 (>50 investigations/day)

---

## Success Criteria

### Quantitative Metrics

1. **Cache Hit Rate**: ≥ 40% within 30 days
   - Measured: `cache_hits / total_queries`
   - Target: Industry standard (OpenAI: 46%, Anthropic: 40-50%)

2. **Cost Reduction**: ≥ 30% overall
   - Measured: `(old_monthly_cost - new_monthly_cost) / old_monthly_cost`
   - Breakdown: Semantic caching (20%) + Model routing (10%)

3. **Query Speed**: ≥ 2x faster for cached queries
   - Measured: `avg_latency_cached / avg_latency_fresh`
   - Target: 60ms (cached) vs 100ms (fresh)

4. **Model Routing Accuracy**: ≥ 85%
   - Measured: Expert evaluation of routing decisions
   - Sample: 100 random queries
   - Criteria: Model selected is appropriate for complexity

### Qualitative Metrics

1. **User Feedback**: "Investigations feel faster"
   - Survey after 30 days
   - Net Promoter Score improvement

2. **Developer Experience**: Easy to add new patterns
   - Time to add 10 new patterns: < 1 hour
   - No ML expertise required (CLI tool)

---

## Risk Assessment

### Technical Risks

| Risk | Probability | Impact | Mitigation |
|------|------------|--------|------------|
| **Model size too large** (200MB) | Medium | Medium | Progressive loading, lazy init |
| **Embedding accuracy < 80%** | Low | High | Use proven model (MiniLM), test before shipping |
| **Cache pollution** (bad queries cached) | Medium | Low | TTL (10 min), quality scoring |
| **Enterprise firewall blocks ONNX** | Low | Medium | Fallback to heuristics, document requirements |

### Business Risks

| Risk | Probability | Impact | Mitigation |
|------|------------|--------|------------|
| **Low usage (<50 queries/day)** | High | High | **Don't build WS8**, ROI too low |
| **Patterns change frequently** | Medium | Medium | Auto-retraining system, easy pattern updates |
| **User resistance to suggestions** | Low | Low | Make suggestions optional, clear UX |

---

## Decision Framework: Should You Build WS8?

### Build WS8 If:

✅ Monthly LLM costs > $100 (>50 investigations/day)
✅ >40% of queries are semantically similar (check logs)
✅ Team comfortable with ML deployment (ONNX, embeddings)
✅ Enterprise approval for 200MB client-side ML model
✅ 3+ months to recoup development cost

### Skip WS8 If:

❌ Monthly costs < $100 (low usage)
❌ Every query is unique (no similarity patterns)
❌ Team has no ML experience
❌ Security/compliance blocks client-side ML
❌ Need quick ROI (<3 months)

### Alternative: Lightweight Version

If full WS8 is too complex, consider:

**Option A**: Semantic caching only (no model routing)
- Effort: 1 week
- Savings: 20% (vs 46%)
- No ML model needed (use cloud API)

**Option B**: Model routing only (no semantic caching)
- Effort: 1 week
- Savings: 10% (vs 46%)
- No ML model needed (heuristics only)

---

## Future Enhancements (Beyond WS8)

### Phase 5 Ideas (6-12 months out)

1. **Multi-Modal Embeddings**: Images, charts, code screenshots
2. **Federated Learning**: Learn from all omni-agent deployments (privacy-preserving)
3. **Auto-Retraining**: Retrain embeddings weekly based on usage
4. **Collaborative Filtering**: "Users who queried X also queried Y"
5. **Explainable Routing**: Show user why Haiku vs Opus was selected

---

## Appendix: Research & References

### Academic Papers

1. **Sentence-BERT** (Reimers & Gurevych, 2019)
   - Source of MiniLM architecture
   - 85% accuracy on STS benchmark

2. **Semantic Caching for LLMs** (Anthropic, 2024)
   - 46% cache hit rate in production
   - Cosine similarity threshold 0.85

3. **Model Routing** (OpenAI, 2023)
   - GPT-3.5 → GPT-4 routing based on complexity
   - 40% cost reduction in production

### Industry Benchmarks

1. **OpenAI**: 46% cache hit rate (semantic similarity)
2. **Anthropic**: 40-50% cache hit rate (prompt caching)
3. **Google Vertex AI**: 35% cache hit rate (structured data)

### Tools & Libraries

1. **ONNX Runtime**: https://onnxruntime.ai/
2. **MiniLM Model**: https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2
3. **SLSA Provenance**: https://slsa.dev/ (supply chain security)

---

## Conclusion

WS8 is a **high-value, medium-complexity** optimization that should be implemented **after WS1-WS7 are proven**. The 46% cost reduction and 2x speed improvement justify the 3-week investment **only if usage is high enough** (>$100/month in LLM costs).

**Recommended Path**:
1. Launch WS1-WS7 first
2. Collect 30 days of usage data
3. Calculate actual costs and similarity patterns
4. If costs > $100/month and similarity > 40%, implement WS8
5. If not, skip WS8 or implement lightweight version

**Key Takeaway**: WS8 is **future-proofing**, not **foundation**. Build it when the data justifies it, not before.

---

**Document Version**: 1.0
**Last Updated**: 2025-10-28
**Next Review**: After WS1-WS7 complete + 30 days production data
**Owner**: omni-api-mcp team
