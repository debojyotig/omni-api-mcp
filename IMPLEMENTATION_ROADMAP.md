# Implementation Roadmap

This document provides a phased implementation plan for the Supply Chain API MCP Server, designed to allow incremental development across multiple sessions while maintaining context.

## Implementation Philosophy

**Incremental & Testable**: Each phase delivers working, testable functionality
**Session-Resumable**: Clear checkpoints allow resuming in new sessions
**Documentation-Driven**: Implementation follows the detailed design specs

---

## Phase Overview

### Phase 1: Foundation (MVP)
**Goal**: Basic MCP server with simple REST API calling
**Duration**: 2-3 sessions
**Deliverable**: Working MCP server that can call REST APIs with auth

### Phase 2: Core Features
**Goal**: Add GraphQL, discovery, and basic diagnostics
**Duration**: 3-4 sessions
**Deliverable**: Full discovery and diagnostic capabilities

### Phase 3: Advanced Features
**Goal**: Pattern learning, caching, resilience
**Duration**: 2-3 sessions
**Deliverable**: Production-ready server with learning

### Phase 4: Production Hardening
**Goal**: Monitoring, testing, deployment
**Duration**: 2-3 sessions
**Deliverable**: Deployable, monitored system

### Phase 5: Vercel AI SDK Integration
**Goal**: Optimize MCP server for AI agent use cases
**Duration**: 3-4 sessions
**Deliverable**: AI-agent ready server with enhanced UX

---

## Session-Based Progress Tracking

### Progress File: `IMPLEMENTATION_PROGRESS.json`

This file tracks what's been built:

```json
{
  "version": "1.0",
  "lastUpdated": "2025-10-17T19:30:00Z",
  "currentPhase": "phase-1",
  "currentTask": "1.3",
  "completedTasks": ["1.1", "1.2"],
  "sessionHistory": [
    {
      "sessionId": 1,
      "date": "2025-10-17",
      "tasksCompleted": ["1.1", "1.2"],
      "notes": "Set up project, config system"
    }
  ],
  "nextSteps": [
    "Implement REST client (task 1.3)",
    "Add bearer auth provider (task 1.4)"
  ]
}
```

### Session Resume Protocol

**At start of each session:**
1. Read `IMPLEMENTATION_PROGRESS.json`
2. Review `completedTasks` and `nextSteps`
3. Run existing tests to verify what works
4. Continue from `currentTask`

**At end of each session:**
1. Update `IMPLEMENTATION_PROGRESS.json`
2. Run all tests
3. Document what was built
4. List clear next steps

---

## Phase 1: Foundation (MVP)

### Goals
- ✅ Basic MCP server that responds to tool calls
- ✅ Configuration system (service registry, env vars)
- ✅ REST client with authentication
- ✅ One working tool: `call_rest_api`

### Tasks

#### Task 1.1: Project Setup
**Estimated Time**: 30 minutes
**Dependencies**: None

**Deliverables:**
```bash
supply-chain-api-mcp/
├── package.json
├── tsconfig.json
├── .env.example
├── .gitignore
└── src/
    └── index.ts
```

**Actions:**
1. Initialize Node.js project
2. Install dependencies:
   ```json
   {
     "@modelcontextprotocol/sdk": "^1.0.0",
     "axios": "^1.6.0",
     "zod": "^3.22.0",
     "dotenv": "^16.3.0"
   }
   ```
3. Configure TypeScript (strict mode)
4. Create basic MCP server skeleton

**Test:**
```bash
npm run build  # Should compile without errors
```

**Checkpoint File:** `checkpoints/1.1-project-setup.md`

---

#### Task 1.2: Configuration System
**Estimated Time**: 45 minutes
**Dependencies**: Task 1.1

**Deliverables:**
```typescript
src/
├── config/
│   ├── loader.ts          # Load config files
│   ├── validator.ts       # Validate config
│   └── schema.ts          # Zod schemas
└── types/
    └── config.ts          # TypeScript types
```

**Actions:**
1. Create Zod schemas for service config
2. Implement config file loader
3. Add environment variable validation
4. Create example config files

**Test:**
```typescript
// tests/config/loader.test.ts
describe('ConfigLoader', () => {
  it('should load valid config', () => {
    const config = loadConfig('./fixtures/valid-config.json');
    expect(config.services.orders).toBeDefined();
  });

  it('should validate required fields', () => {
    expect(() => {
      loadConfig('./fixtures/invalid-config.json');
    }).toThrow();
  });
});
```

**Checkpoint File:** `checkpoints/1.2-config-system.md`

---

#### Task 1.3: REST Client
**Estimated Time**: 1 hour
**Dependencies**: Task 1.2

**Deliverables:**
```typescript
src/
└── engine/
    ├── rest-client.ts     # REST client implementation
    └── client-manager.ts  # Manage client instances
```

**Actions:**
1. Create RESTClient class using axios
2. Implement basic request method
3. Add timeout and error handling
4. Create client manager for multiple services

**Test:**
```typescript
describe('RESTClient', () => {
  it('should make GET request', async () => {
    const client = new RESTClient(mockConfig);
    const response = await client.request({
      method: 'GET',
      path: '/test'
    });
    expect(response.statusCode).toBe(200);
  });

  it('should handle timeouts', async () => {
    const client = new RESTClient({ timeout: 100 });
    await expect(client.request({ method: 'GET', path: '/slow' }))
      .rejects.toThrow('Timeout');
  });
});
```

**Checkpoint File:** `checkpoints/1.3-rest-client.md`

---

#### Task 1.4: Authentication (Bearer)
**Estimated Time**: 45 minutes
**Dependencies**: Task 1.3

**Deliverables:**
```typescript
src/
└── engine/
    ├── auth-manager.ts           # Auth manager
    └── auth-providers/
        └── bearer.ts             # Bearer token provider
```

**Actions:**
1. Create AuthProvider interface
2. Implement BearerAuthProvider
3. Integrate with REST client
4. Load tokens from environment

**Test:**
```typescript
describe('BearerAuthProvider', () => {
  it('should add Authorization header', async () => {
    const provider = new BearerAuthProvider();
    const headers = await provider.getHeaders({
      type: 'bearer',
      token: 'test-token'
    });
    expect(headers['Authorization']).toBe('Bearer test-token');
  });
});
```

**Checkpoint File:** `checkpoints/1.4-bearer-auth.md`

---

#### Task 1.5: First Tool - call_rest_api
**Estimated Time**: 1 hour
**Dependencies**: Tasks 1.3, 1.4

**Deliverables:**
```typescript
src/
├── tools/
│   ├── registry.ts              # Tool registration
│   └── generic/
│       └── call-rest-api.ts     # call_rest_api implementation
└── index.ts                     # MCP server with tool
```

**Actions:**
1. Create tool handler for `call_rest_api`
2. Define Zod input schema
3. Implement path parameter substitution
4. Register tool with MCP server
5. Handle responses and errors

**Test:**
```typescript
describe('call_rest_api tool', () => {
  it('should call API with path params', async () => {
    const result = await callRestApi({
      service: 'test',
      method: 'GET',
      path: '/users/{id}',
      pathParams: { id: '123' }
    });
    expect(result.success).toBe(true);
    expect(result.data.id).toBe('123');
  });
});
```

**Manual Test:**
```bash
# Start server
npm start

# Test with MCP Inspector
npx @modelcontextprotocol/inspector node dist/index.js

# Call tool through Claude Desktop
```

**Checkpoint File:** `checkpoints/1.5-first-tool.md`

---

### Phase 1 Completion Criteria

- [ ] MCP server starts without errors
- [ ] Can load service configuration
- [ ] Can make REST API calls
- [ ] Bearer auth works
- [ ] `call_rest_api` tool functional
- [ ] All Phase 1 tests pass
- [ ] Can test with real API or mock server

**Phase 1 Deliverable:**
A working MCP server that can call REST APIs with bearer authentication.

---

## Phase 2: Core Features

### Goals
- GraphQL support
- Discovery tools (introspection, pattern exploration)
- Diagnostic tools (correlation, timeline)
- More auth methods

### Tasks

#### Task 2.1: GraphQL Client
**Estimated Time**: 1 hour
**Dependencies**: Phase 1 complete

**Deliverables:**
```typescript
src/engine/
└── graphql-client.ts
```

**Actions:**
1. Install graphql-request
2. Create GraphQLClient class
3. Implement query/mutation execution
4. Add error handling

**Checkpoint File:** `checkpoints/2.1-graphql-client.md`

---

#### Task 2.2: call_graphql Tool
**Estimated Time**: 45 minutes
**Dependencies**: Task 2.1

**Deliverables:**
```typescript
src/tools/generic/
└── call-graphql.ts
```

**Actions:**
1. Create tool handler
2. Define input schema
3. Execute queries with variables
4. Format responses

**Checkpoint File:** `checkpoints/2.2-call-graphql-tool.md`

---

#### Task 2.3: GraphQL Introspection
**Estimated Time**: 1 hour
**Dependencies**: Task 2.2

**Deliverables:**
```typescript
src/
├── engine/
│   └── graphql-discovery.ts
└── tools/discovery/
    └── introspect-graphql.ts
```

**Actions:**
1. Implement introspection query
2. Parse schema structure
3. Cache schemas
4. Create introspection tool

**Checkpoint File:** `checkpoints/2.3-graphql-introspection.md`

---

#### Task 2.4: REST Pattern Discovery
**Estimated Time**: 1.5 hours
**Dependencies**: Phase 1

**Deliverables:**
```typescript
src/
├── engine/
│   └── rest-discovery.ts
└── tools/discovery/
    └── explore-rest.ts
```

**Actions:**
1. Implement pattern matching
2. Try common endpoint patterns
3. Analyze successful responses
4. Create explore_rest_patterns tool

**Checkpoint File:** `checkpoints/2.4-rest-discovery.md`

---

#### Task 2.5: Response Analyzer
**Estimated Time**: 1 hour
**Dependencies**: Task 2.4

**Deliverables:**
```typescript
src/
├── engine/
│   └── response-analyzer.ts
└── tools/discovery/
    └── analyze-response.ts
```

**Actions:**
1. Infer JSON schema from responses
2. Detect pagination patterns
3. Extract HAL links
4. Create analyze_rest_response tool

**Checkpoint File:** `checkpoints/2.5-response-analyzer.md`

---

#### Task 2.6: Member Data Correlation
**Estimated Time**: 1.5 hours
**Dependencies**: Tasks 2.1, 2.2

**Deliverables:**
```typescript
src/tools/diagnostic/
└── correlate-member.ts
```

**Actions:**
1. Fetch member from multiple services
2. Normalize data structures
3. Compare fields across services
4. Generate correlation report

**Checkpoint File:** `checkpoints/2.6-correlate-member.md`

---

#### Task 2.7: Order Timeline Tracing
**Estimated Time**: 1.5 hours
**Dependencies**: Tasks 2.1, 2.2

**Deliverables:**
```typescript
src/tools/diagnostic/
└── trace-order.ts
```

**Actions:**
1. Query order from all services
2. Extract timestamps and events
3. Sort chronologically
4. Identify anomalies

**Checkpoint File:** `checkpoints/2.7-trace-order.md`

---

#### Task 2.8: Additional Auth Providers
**Estimated Time**: 1 hour each
**Dependencies**: Task 1.4

**Deliverables:**
```typescript
src/engine/auth-providers/
├── api-key.ts
├── basic.ts
└── oauth2.ts
```

**Actions:**
1. Implement API Key provider
2. Implement Basic Auth provider
3. Implement OAuth2 provider (with refresh)
4. Test each provider

**Checkpoint File:** `checkpoints/2.8-auth-providers.md`

---

### Phase 2 Completion Criteria

- [ ] GraphQL queries work
- [ ] Schema introspection works
- [ ] REST discovery finds endpoints
- [ ] Member correlation works
- [ ] Order timeline works
- [ ] All auth types functional
- [ ] All Phase 2 tests pass

**Phase 2 Deliverable:**
Full-featured MCP server with discovery and diagnostics.

---

## Phase 3: Advanced Features

### Goals
- Pattern learning system
- Caching (schema, patterns, responses)
- Resilience (circuit breaker, retry)
- Response processing

### Tasks

#### Task 3.1: Pattern Storage
**Estimated Time**: 1.5 hours
**Dependencies**: Phase 2 complete

**Deliverables:**
```typescript
src/storage/
├── pattern-store.ts
└── stores/
    ├── json-store.ts
    └── sqlite-store.ts
```

**Actions:**
1. Create PatternStore interface
2. Implement JSON file storage
3. Implement SQLite storage
4. Add CRUD operations

**Checkpoint File:** `checkpoints/3.1-pattern-storage.md`

---

#### Task 3.2: Pattern Learning Engine
**Estimated Time**: 1 hour
**Dependencies**: Task 3.1

**Deliverables:**
```typescript
src/engine/
├── pattern-learning.ts
└── pattern-matcher.ts
```

**Actions:**
1. Record successful API calls
2. Pattern similarity matching
3. Usage statistics tracking
4. Pattern suggestions

**Checkpoint File:** `checkpoints/3.2-pattern-learning.md`

---

#### Task 3.3: Learning Tools
**Estimated Time**: 45 minutes
**Dependencies**: Task 3.2

**Deliverables:**
```typescript
src/tools/learning/
├── save-pattern.ts
├── search-patterns.ts
└── service-stats.ts
```

**Actions:**
1. Create save_api_pattern tool
2. Create search_learned_patterns tool
3. Create get_service_stats tool

**Checkpoint File:** `checkpoints/3.3-learning-tools.md`

---

#### Task 3.4: Replace PatternMatcher with Fuse.js
**Estimated Time**: 2 hours
**Dependencies**: Task 3.2 (Pattern Learning Engine)
**Priority**: HIGH - Reduces maintenance burden

**Background:**
Currently, we have a custom fuzzy matching implementation in PatternMatcher with manual Levenshtein distance calculation and custom scoring (40pts service, 20pts API type, 5pts per tag, 30pts text). This reinvents the wheel when battle-tested libraries exist.

**Deliverables:**
```typescript
src/engine/
├── pattern-matcher.ts        # Refactored to use Fuse.js
└── pattern-scoring.ts         # Custom scoring logic (optional)
package.json                   # Add fuse.js dependency
```

**Actions:**
1. Install Fuse.js (`npm install fuse.js`)
2. Refactor PatternMatcher to use Fuse.js for fuzzy search
3. Configure Fuse.js with weighted keys matching our scoring:
   - service: 40% weight
   - apiType: 20% weight
   - tags: 15% weight (per tag)
   - name: 15% weight
   - description: 10% weight
4. Set appropriate threshold (0.4 recommended)
5. Update tests to work with Fuse.js scoring
6. Benchmark performance vs old implementation
7. Update documentation

**Benefits:**
- Battle-tested library (65k+ GitHub stars)
- Better performance on large pattern datasets
- Configurable and well-maintained
- Reduces custom code maintenance

**Migration Strategy:**
- Keep old PatternMatcher temporarily as PatternMatcherLegacy
- Add feature flag to switch between implementations
- Remove legacy code after validation

**Test:**
```typescript
describe('PatternMatcher with Fuse.js', () => {
  it('should find similar patterns with weighted scoring', () => {
    const patterns = [
      { service: 'orders', apiType: 'rest', name: 'Get order', tags: ['order'] },
      { service: 'members', apiType: 'graphql', name: 'Get member', tags: ['member'] }
    ];

    const results = matcher.findSimilar(patterns, {
      service: 'orders',
      searchText: 'order'
    });

    expect(results[0].pattern.service).toBe('orders');
    expect(results[0].score).toBeGreaterThan(0.6);
  });

  it('should handle typos and fuzzy matching', () => {
    const results = matcher.findSimilar(patterns, {
      searchText: 'ordr'  // typo
    });

    expect(results.length).toBeGreaterThan(0);
  });
});
```

**Checkpoint File:** `checkpoints/3.4-fuse-js-integration.md`

---

#### Task 3.5: Cache Manager with cache-manager
**Estimated Time**: 1.5 hours
**Dependencies**: Phase 2
**Priority**: MEDIUM - Use established library instead of custom implementation

**Background:**
Originally planned to build custom caching from scratch. Instead, use the well-maintained cache-manager library (v7.2.3) which provides multiple backend support and production-ready features.

**Deliverables:**
```typescript
src/engine/
└── cache-manager.ts
package.json                   # Add cache-manager dependency
```

**Actions:**
1. Install cache-manager (`npm install cache-manager`)
2. Create CacheManager wrapper class
3. Implement memory cache backend (default)
4. Add schema caching for GraphQL introspection
5. Add pattern search result caching
6. Implement TTL management per cache type:
   - GraphQL schemas: 1 hour
   - REST discovery results: 30 minutes
   - Pattern search: 5 minutes
7. Add cache invalidation hooks
8. Configure max cache sizes
9. Add Redis backend support (optional, for future)

**Benefits:**
- Multiple backends (memory, Redis, filesystem)
- Consistent, well-tested API
- Active maintenance (released 5 days ago)
- Avoids building custom TTL/eviction logic
- Easy to switch backends later

**Cache Configuration:**
```typescript
interface CacheConfig {
  default: {
    store: 'memory',
    max: 100,        // max items
    ttl: 300000      // 5 minutes
  },
  schemas: {
    ttl: 3600000     // 1 hour
  },
  patterns: {
    ttl: 300000,     // 5 minutes
    max: 50
  }
}
```

**Test:**
```typescript
describe('CacheManager', () => {
  it('should cache and retrieve GraphQL schema', async () => {
    await cacheManager.set('schema:orders', orderSchema, 3600000);
    const cached = await cacheManager.get('schema:orders');
    expect(cached).toEqual(orderSchema);
  });

  it('should expire cache after TTL', async () => {
    await cacheManager.set('test', 'value', 100); // 100ms TTL
    await sleep(150);
    const cached = await cacheManager.get('test');
    expect(cached).toBeUndefined();
  });

  it('should invalidate cache on demand', async () => {
    await cacheManager.set('schema:orders', orderSchema);
    await cacheManager.invalidate('schema:orders');
    const cached = await cacheManager.get('schema:orders');
    expect(cached).toBeUndefined();
  });
});
```

**Checkpoint File:** `checkpoints/3.5-cache-manager.md`

---

#### Task 3.6: Semantic Search Enhancement with Embeddings (OPTIONAL)
**Estimated Time**: 3 hours
**Dependencies**: Task 3.4 (Fuse.js integration)
**Priority**: LOW - Enhancement for better pattern matching

**Background:**
Current pattern matching uses keyword/tag-based fuzzy search. Adding semantic search with embeddings would enable matching patterns based on meaning, not just keywords. For example, "get user info" would match "retrieve member details" even though they share no common keywords.

**Deliverables:**
```typescript
src/engine/
├── semantic-search.ts         # Semantic search engine
├── embedding-generator.ts     # Generate embeddings
└── vector-store.ts            # Store and search vectors
package.json                   # Add @xenova/transformers
```

**Actions:**
1. Install @xenova/transformers (`npm install @xenova/transformers`)
2. Create EmbeddingGenerator class using Xenova/all-MiniLM-L6-v2 model
3. Generate embeddings for pattern descriptions on save
4. Store embeddings in SQLite (add embedding column as BLOB)
5. Implement cosine similarity search
6. Create hybrid search (combine Fuse.js + semantic similarity)
7. Add configuration flag to enable/disable semantic search
8. Generate embeddings for existing patterns (migration)

**Benefits:**
- Semantic similarity beyond keyword matching
- Better handles "similar but different wording" scenarios
- Runs locally (no API calls, no costs)
- Improves pattern discovery quality

**Use Cases:**
- User searches: "get user info" → matches "retrieve member details"
- User searches: "Bitcoin price" → matches "cryptocurrency quotes"
- Agent discovers patterns semantically related to current task

**Configuration:**
```typescript
interface SemanticSearchConfig {
  enabled: boolean;
  model: string;                    // 'Xenova/all-MiniLM-L6-v2'
  hybridWeight: {
    fuzzy: number;                  // 0.6 (60% Fuse.js)
    semantic: number;               // 0.4 (40% embeddings)
  };
  minSemanticSimilarity: number;    // 0.7 threshold
}
```

**Hybrid Search Algorithm:**
```typescript
class HybridPatternSearch {
  async search(query: string, patterns: APIPattern[]): Promise<ScoredPattern[]> {
    // 1. Fuzzy search with Fuse.js
    const fuzzyResults = this.fuseSearch(query, patterns);

    // 2. Semantic search with embeddings
    const queryEmbedding = await this.generateEmbedding(query);
    const semanticResults = this.vectorSearch(queryEmbedding, patterns);

    // 3. Combine scores with weights
    const combined = this.combineScores(fuzzyResults, semanticResults);

    return combined.sort((a, b) => b.score - a.score);
  }
}
```

**Test:**
```typescript
describe('Semantic Search', () => {
  it('should match semantically similar patterns', async () => {
    const patterns = [
      { description: 'Get user information from members API' },
      { description: 'Retrieve cryptocurrency prices' }
    ];

    const results = await semanticSearch.search(
      'fetch member details',  // Different words, same meaning
      patterns
    );

    expect(results[0].pattern.description).toContain('user information');
    expect(results[0].semanticScore).toBeGreaterThan(0.7);
  });

  it('should combine fuzzy and semantic scores', async () => {
    const results = await hybridSearch.search('Bitcoin price', patterns);

    expect(results[0].score).toBe(
      fuzzyScore * 0.6 + semanticScore * 0.4
    );
  });
});
```

**Performance Considerations:**
- Model loading: ~100ms (one-time on startup)
- Embedding generation: ~10-50ms per text
- Vector search: O(n) for small datasets (<1000 patterns)
- Consider adding FAISS or similar for large-scale vector search

**Migration Path:**
```typescript
// Generate embeddings for existing patterns
async function migrateExistingPatterns() {
  const patterns = await patternStore.getAllPatterns();
  for (const pattern of patterns) {
    const embedding = await embeddingGenerator.generate(
      pattern.description + ' ' + pattern.name
    );
    await patternStore.updateEmbedding(pattern.id, embedding);
  }
}
```

**Checkpoint File:** `checkpoints/3.6-semantic-search.md`

---

#### Task 3.6.1: Integrate Semantic Search into MCP Tools
**Estimated Time**: 1.5 hours
**Dependencies**: Task 3.6 (Semantic Search Enhancement)
**Priority**: MEDIUM - Expose semantic search functionality via MCP

**Background:**
Task 3.6 built the semantic search foundation (EmbeddingGenerator, SemanticSearch, HybridPatternSearch), but it's not currently exposed through the MCP tools. Users can't leverage semantic search when searching for patterns via the `search_learned_patterns` tool. This task integrates the semantic search components into the pattern learning engine and MCP tools.

**Deliverables:**
```typescript
src/engine/pattern-learning.ts      # Updated to use HybridPatternSearch
src/tools/learning/save-pattern.ts  # Generate embeddings on save
src/tools/learning/search-patterns.ts # Optional semantic mode parameter
tests/                               # Integration tests
```

**Actions:**
1. Modify `PatternLearningEngine` to initialize and use `HybridPatternSearch` instead of `PatternMatcher` alone
2. Update `savePattern()` in pattern-learning.ts to generate embeddings when saving patterns
3. Add optional `searchMode` parameter to `search_learned_patterns` tool (fuzzy|semantic|hybrid)
4. Generate embeddings for existing patterns in database (migration)
5. Add configuration to enable/disable semantic search
6. Test semantic search through MCP server

**Configuration:**
```typescript
interface PatternLearningConfig {
  enabled: boolean;
  storageType: 'sqlite' | 'json';
  semanticSearch?: {
    enabled: boolean;           // Enable semantic search
    hybridWeights?: {
      fuzzy: number;           // Default: 0.6
      semantic: number;        // Default: 0.4
    };
  };
}
```

**Code Changes:**

**1. Update PatternLearningEngine:**
```typescript
// src/engine/pattern-learning.ts

import { HybridPatternSearch } from './hybrid-search.js';
import { SemanticSearch } from './semantic-search.js';
import { EmbeddingGenerator } from './embedding-generator.js';

export class PatternLearningEngine {
  private embeddingGenerator?: EmbeddingGenerator;
  private semanticSearch?: SemanticSearch;
  private hybridSearch?: HybridPatternSearch;

  constructor(config: PatternLearningConfig, patternStore: PatternStore) {
    this.config = config;
    this.patternStore = patternStore;
    this.patternMatcher = new PatternMatcher();

    // Initialize semantic search if enabled
    if (config.semanticSearch?.enabled) {
      this.embeddingGenerator = new EmbeddingGenerator();
      this.semanticSearch = new SemanticSearch(this.embeddingGenerator);
      this.hybridSearch = new HybridPatternSearch(
        this.patternMatcher,
        this.semanticSearch,
        config.semanticSearch.hybridWeights
      );
    }
  }

  async suggestPatterns(context: SuggestionContext) {
    let patterns = await this.patternStore.getAllPatterns();

    // Use hybrid search if semantic enabled and patterns have embeddings
    if (this.hybridSearch && context.searchText) {
      const patternsWithEmbeddings = patterns.filter(p => p.embedding);
      if (patternsWithEmbeddings.length > 0) {
        return await this.hybridSearch.search(
          patternsWithEmbeddings,
          {
            service: context.service,
            apiType: context.apiType,
            tags: context.tags,
            searchText: context.searchText,
          },
          context.limit || 10
        );
      }
    }

    // Fallback to fuzzy-only search
    return this.patternMatcher.findSimilar(/* ... */);
  }
}
```

**2. Generate Embeddings on Save:**
```typescript
// src/tools/learning/save-pattern.ts or pattern-learning.ts

async savePattern(pattern: APIPattern): Promise<void> {
  // Generate embedding if semantic search enabled
  if (this.semanticSearch && this.embeddingGenerator) {
    const embedding = await this.embeddingGenerator.generate(
      `${pattern.name}. ${pattern.description}`
    );
    (pattern as any).embedding = embedding;
  }

  await this.patternStore.savePattern(pattern);
}
```

**3. Add Search Mode Parameter (Optional):**
```typescript
// src/tools/learning/search-patterns.ts

export const SearchLearnedPatternsInputSchema = z.object({
  query: z.string().optional(),
  service: z.string().optional(),
  apiType: z.enum(['rest', 'graphql']).optional(),
  tags: z.array(z.string()).optional(),
  limit: z.number().int().positive().max(100).optional(),
  searchMode: z.enum(['fuzzy', 'semantic', 'hybrid']).optional(),
});
```

**Test:**
```typescript
describe('Semantic Search Integration', () => {
  it('should use hybrid search when semantic enabled', async () => {
    await savePattern({
      name: 'Get Member Orders',
      description: 'Retrieve all orders for a specific member',
      // ...
    });

    // Search with semantic understanding
    const results = await searchPatterns({
      query: 'fetch customer purchases',  // Different words, same meaning
    });

    expect(results[0].name).toBe('Get Member Orders');
    expect(results[0].matchType).toBe('hybrid');
  });
});
```

**Benefits:**
- Semantic search accessible through MCP tools
- Users can find patterns by meaning, not just keywords
- Hybrid search provides best of both worlds
- Backward compatible (falls back to fuzzy if no embeddings)

**Migration:**
```bash
# Generate embeddings for existing patterns
node scripts/migrate-embeddings.js
```

**Checkpoint File:** `checkpoints/3.6.1-semantic-search-integration.md`

---

#### Task 3.6.2: Fix Semantic Search Initialization (BUG FIX)
**Estimated Time**: 15 minutes
**Dependencies**: Task 3.6.1 (Semantic Search Integration)
**Priority**: CRITICAL - Semantic search non-functional without this fix

**Background:**
Task 3.6.1 integrated semantic search into the PatternLearningEngine, but missed calling the `initialize()` method. As a result, semantic search components (EmbeddingGenerator, SemanticSearch, HybridPatternSearch) are never loaded, embeddings are not generated, and the feature is completely non-functional despite being "enabled" in configuration.

**Issue Discovered:**
User question: "if semanticSearch is enabled why model is not downloaded?"

**Root Cause:**
```typescript
// src/index.ts (lines 50-63) - BEFORE FIX
learningEngine = new PatternLearningEngine(patternStore, {
  enabled: true,
  semanticSearch: {
    enabled: true,  // ← Config says "enabled"
  },
});
console.error('Pattern learning engine initialized (semantic search enabled)');
// ❌ But initialize() was never called!
```

The `PatternLearningEngine.initialize()` method contains the dynamic import logic that loads semantic search components. Without calling it, components remain uninitialized.

**Deliverables:**
```typescript
src/index.ts                    # Add await learningEngine.initialize()
test-semantic-init.js           # Verification test script
checkpoints/3.6.2-semantic-search-initialization-fix.md
```

**Fix:**
```typescript
// src/index.ts (line 63) - AFTER FIX
learningEngine = new PatternLearningEngine(patternStore, {
  enabled: true,
  autoSave: false,
  minSuccessCount: 1,
  maxPatterns: 10000,
  semanticSearch: {
    enabled: true,
    hybridWeights: {
      fuzzy: 0.6,
      semantic: 0.4,
    },
  },
});
await learningEngine.initialize();  // ← ADD THIS LINE
console.error('Pattern learning engine initialized (semantic search enabled)');
```

**What initialize() Does:**
From `src/engine/pattern-learning.ts` (lines 87-115):
```typescript
async initialize(): Promise<void> {
  await this.patternStore.initialize();

  // Dynamically import and initialize semantic search components if enabled
  if (this.config.semanticSearch?.enabled) {
    try {
      const { EmbeddingGenerator } = await import('./embedding-generator.js');
      const { SemanticSearch } = await import('./semantic-search.js');
      const { HybridPatternSearch } = await import('./hybrid-search.js');

      this.embeddingGenerator = new EmbeddingGenerator();
      this.semanticSearch = new SemanticSearch(this.embeddingGenerator);
      this.hybridSearch = new HybridPatternSearch(
        this.patternMatcher,
        this.semanticSearch,
        { weights: this.config.semanticSearch.hybridWeights || { fuzzy: 0.6, semantic: 0.4 } }
      );
    } catch (error) {
      console.error('Failed to initialize semantic search:', error);
      console.error('Semantic search will be disabled');
    }
  }
}
```

**Lazy Loading Preserved:**
The ~23MB model (Xenova/all-MiniLM-L6-v2) still downloads lazily:
- **Server startup**: +171ms (load semantic search components only)
- **First embedding generation**: +2-5 seconds (downloads model)
- **Subsequent embeddings**: <100ms (model cached)

This preserves fast startup while making semantic search functional.

**Testing:**
```bash
# Build project
npm run build

# Run all unit tests
npm test
# ✅ Test Suites: 23 passed
# ✅ Tests: 438 passed, 2 skipped

# Verify semantic search initialization
node test-semantic-init.js
# ✅ All 6 test steps pass
# ✅ Embeddings generated (384 dimensions)
# ✅ Hybrid search works
```

**Impact:**
- **Before Fix**: Semantic search completely non-functional
  - Components never loaded
  - Model never downloaded
  - Embeddings not generated
  - Hybrid search falls back to fuzzy-only

- **After Fix**: Semantic search fully functional
  - Components load at startup (+171ms)
  - Model downloads on first use (lazy)
  - Embeddings generated automatically (384-dim)
  - Hybrid search combines fuzzy + semantic matching

**Lessons Learned:**
1. **Constructor ≠ Initialization**: Creating an instance doesn't mean components are loaded
2. **Test end-to-end**: Unit tests passed, but feature was broken
3. **Document initialization requirements**: Make it explicit in code comments
4. **Follow session resume guide**: Should have created proper task and checkpoint

**Checkpoint File:** `checkpoints/3.6.2-semantic-search-initialization-fix.md`

---

#### Task 3.7: Circuit Breaker
**Estimated Time**: 1 hour
**Dependencies**: Phase 1

**Deliverables:**
```typescript
src/utils/
└── circuit-breaker.ts
```

**Actions:**
1. Implement 3-state circuit breaker
2. Track failure counts
3. Auto-reset logic
4. Integrate with clients

**Checkpoint File:** `checkpoints/3.7-circuit-breaker.md`

---

#### Task 3.8: Retry Logic
**Estimated Time**: 45 minutes
**Dependencies**: Phase 1

**Deliverables:**
```typescript
src/utils/
└── smart-retry.ts
```

**Actions:**
1. Exponential backoff calculation
2. Jitter for retry timing
3. Retryable error detection
4. Integrate with clients

**Checkpoint File:** `checkpoints/3.8-retry-logic.md`

---

#### Task 3.9: Rate Limiter
**Estimated Time**: 45 minutes
**Dependencies**: Phase 1

**Deliverables:**
```typescript
src/utils/
└── rate-limiter.ts
```

**Actions:**
1. Token bucket algorithm
2. Per-service rate limiting
3. Burst capacity
4. Integration

**Checkpoint File:** `checkpoints/3.9-rate-limiter.md`

---

#### Task 3.10: Response Processor
**Estimated Time**: 1 hour
**Dependencies**: Phase 2

**Deliverables:**
```typescript
src/engine/
└── response-processor.ts
```

**Actions:**
1. Normalize responses
2. Extract metadata
3. Structured error formatting
4. PII redaction (optional)

**Checkpoint File:** `checkpoints/3.10-response-processor.md`

---

#### Task 3.11: Smart Auto-Save with Filtering (OPTIONAL)
**Estimated Time**: 2 hours
**Dependencies**: Task 3.3 (Learning Tools)
**Priority**: LOW - Enhancement for automatic pattern learning

**Deliverables:**
```typescript
src/engine/
├── pattern-auto-save.ts        # Smart auto-save engine
└── pattern-filters.ts          # Filtering logic
src/types/
└── auto-save-config.ts         # Configuration types
```

**Background:**
Currently, pattern learning uses manual save (autoSave: false), requiring explicit save_api_pattern tool calls. This task implements intelligent automatic pattern saving with configurable filters to capture valuable patterns while avoiding noise.

**Goals:**
- Automatically save high-quality, reusable patterns
- Filter out sensitive data, one-time queries, and test calls
- Provide configurable rules for what gets saved
- Maintain pattern database quality

**Actions:**

1. **Create Auto-Save Configuration Schema**
   ```typescript
   interface AutoSaveConfig {
     enabled: boolean;
     mode: 'manual' | 'smart' | 'aggressive';
     filters: {
       // Quality filters
       minSuccessRate?: number;           // e.g., 0.8 (80%)
       minUsageCount?: number;             // e.g., 2 (used 2+ times)
       minQualityScore?: number;           // e.g., 0.7

       // Data filters
       excludeSensitiveData: boolean;      // PII detection
       excludeOneTimeQueries: boolean;     // Skip obvious one-offs
       excludeTestPatterns: boolean;       // Skip test/* patterns

       // Pattern type filters
       allowedServices?: string[];         // Whitelist services
       blockedServices?: string[];         // Blacklist services
       allowedApiTypes?: ('rest' | 'graphql')[];

       // Request characteristics
       maxPathDepth?: number;              // Skip complex paths
       requireTags?: boolean;              // Must have tags

       // Performance filters
       maxResponseTime?: number;           // Skip slow patterns (ms)
       minCacheability?: number;           // Prefer cacheable patterns
     };
     triggers: {
       saveOnSuccess: boolean;             // Save after successful call
       saveOnRepeat: boolean;              // Save when used N times
       saveOnUserRequest: boolean;         // Save when user says "remember"
     };
     limits: {
       maxPatternsPerService?: number;     // Prevent bloat
       maxTotalPatterns?: number;          // Global limit
       deduplication: boolean;             // Prevent duplicate patterns
     };
   }
   ```

2. **Implement Pattern Quality Analyzer**
   ```typescript
   class PatternQualityAnalyzer {
     // Analyze if pattern is worth saving
     analyzePattern(pattern, context): QualityScore;

     // Detect sensitive data in pattern
     containsSensitiveData(pattern): boolean;

     // Check if pattern is reusable
     isReusable(pattern): boolean;

     // Detect one-time query patterns
     isOneTimeQuery(pattern): boolean;
   }
   ```

3. **Implement Smart Auto-Save Engine**
   ```typescript
   class SmartAutoSaveEngine {
     constructor(
       learningEngine: PatternLearningEngine,
       config: AutoSaveConfig
     );

     // Called after each API interaction
     async onInteractionComplete(interaction: APIInteraction): Promise<void>;

     // Decide if pattern should be saved
     shouldSavePattern(pattern, context): SaveDecision;

     // Apply filters
     applyFilters(pattern): FilterResult;

     // Deduplicate before saving
     async deduplicatePattern(pattern): Promise<boolean>;
   }
   ```

4. **Implement Sensitive Data Detection**
   ```typescript
   class SensitiveDataDetector {
     // Detect PII in parameters
     detectPII(data: any): boolean;

     // Check for auth tokens, passwords
     containsCredentials(data: any): boolean;

     // Detect account IDs, SSN, etc.
     containsIdentifiers(data: any): boolean;

     // Sanitize pattern before saving
     sanitize(pattern): SanitizedPattern;
   }
   ```

5. **Implement Pattern Deduplication**
   ```typescript
   class PatternDeduplicator {
     // Check if similar pattern exists
     async findSimilarPatterns(pattern): Promise<APIPattern[]>;

     // Calculate similarity score
     calculateSimilarity(p1, p2): number;

     // Merge patterns if too similar
     async mergePatterns(existing, new): Promise<APIPattern>;
   }
   ```

6. **Add Usage Tracking for Auto-Save Triggers**
   - Track API call frequency
   - Detect repeated patterns (same endpoint + params)
   - Save pattern after N successful uses
   - Example: After calling same endpoint 3 times successfully, auto-save

7. **Integration Points**
   - Hook into PatternLearningEngine.recordInteraction()
   - Add to CallRestApiTool and CallGraphQLTool
   - Emit events for pattern save decisions
   - Add logging for auto-save activity

8. **Configuration Presets**
   ```typescript
   const AUTO_SAVE_PRESETS = {
     manual: {
       enabled: false,
       // Current behavior - no auto-save
     },

     smart: {
       enabled: true,
       mode: 'smart',
       filters: {
         minUsageCount: 2,
         excludeSensitiveData: true,
         excludeOneTimeQueries: true,
         excludeTestPatterns: true,
         maxResponseTime: 5000,
       },
       triggers: {
         saveOnSuccess: false,
         saveOnRepeat: true,
         saveOnUserRequest: true,
       }
     },

     aggressive: {
       enabled: true,
       mode: 'aggressive',
       filters: {
         minSuccessRate: 0.5,
         excludeSensitiveData: true,
       },
       triggers: {
         saveOnSuccess: true,
         saveOnRepeat: true,
         saveOnUserRequest: true,
       }
     }
   };
   ```

**Testing:**
```typescript
describe('SmartAutoSaveEngine', () => {
  it('should save pattern after 2 successful uses', async () => {
    const engine = new SmartAutoSaveEngine(learningEngine, smartConfig);

    // First use - not saved
    await engine.onInteractionComplete(bitcoinPriceCall1);
    expect(await store.getPattern(patternId)).toBeUndefined();

    // Second use - auto-saved!
    await engine.onInteractionComplete(bitcoinPriceCall2);
    expect(await store.getPattern(patternId)).toBeDefined();
  });

  it('should exclude patterns with sensitive data', async () => {
    const pattern = createPattern({
      queryParams: { accountId: '123-45-6789', ssn: 'xxx' }
    });

    const result = await engine.shouldSavePattern(pattern);
    expect(result.shouldSave).toBe(false);
    expect(result.reason).toContain('sensitive data');
  });

  it('should deduplicate similar patterns', async () => {
    // Save Bitcoin price pattern
    await engine.savePattern(bitcoinPattern);

    // Try to save very similar pattern
    const similarPattern = { ...bitcoinPattern, tags: ['crypto'] };
    await engine.onInteractionComplete(similarPattern);

    // Should merge, not create duplicate
    const patterns = await store.getAllPatterns();
    expect(patterns.length).toBe(1);
  });

  it('should respect per-service pattern limits', async () => {
    const engine = new SmartAutoSaveEngine(learningEngine, {
      limits: { maxPatternsPerService: 10 }
    });

    // Save 10 patterns for coingecko
    for (let i = 0; i < 10; i++) {
      await engine.savePattern(createCoinGeckoPattern(i));
    }

    // 11th pattern should not be saved
    const result = await engine.shouldSavePattern(createCoinGeckoPattern(11));
    expect(result.shouldSave).toBe(false);
    expect(result.reason).toContain('service limit');
  });
});
```

**Usage Examples:**

*Mode 1: Manual (Current)*
```typescript
// In index.ts
learningEngine = new PatternLearningEngine(patternStore, {
  autoSave: false  // User/agent must explicitly call save_api_pattern
});
```

*Mode 2: Smart Auto-Save*
```typescript
// In index.ts
const autoSaveEngine = new SmartAutoSaveEngine(learningEngine, AUTO_SAVE_PRESETS.smart);

// Patterns automatically saved after 2 successful uses
// Filters out sensitive data, one-time queries
// Agent can still manually save via save_api_pattern tool
```

*Mode 3: Aggressive Auto-Save*
```typescript
// In index.ts
const autoSaveEngine = new SmartAutoSaveEngine(learningEngine, AUTO_SAVE_PRESETS.aggressive);

// Saves almost everything (except sensitive data)
// Good for initial learning phase
// Can switch to 'smart' mode later
```

**Benefits:**
- **Reduced Agent Overhead**: No need to explicitly call save_api_pattern
- **Better Coverage**: Captures patterns agent might forget to save
- **Quality Control**: Filters prevent database pollution
- **Privacy Protection**: Sensitive data never saved
- **Flexible**: Can switch between manual/smart/aggressive modes
- **Learning Efficiency**: Builds pattern library faster

**Potential Issues & Solutions:**
- **False Positives (saving junk)**: Use minUsageCount filter (save only repeated patterns)
- **False Negatives (missing good patterns)**: Provide manual override via save_api_pattern tool
- **Performance**: Async processing, batch saves
- **Storage Bloat**: Limits per service, deduplication, quality thresholds

**Configuration Location:**
```bash
# In .env
AUTO_SAVE_MODE=smart  # manual | smart | aggressive

# Or in config/server.json
{
  "patternLearning": {
    "autoSave": {
      "mode": "smart",
      "filters": { ... }
    }
  }
}
```

**Checkpoint File:** `checkpoints/3.11-smart-auto-save.md`

---

### Phase 3 Completion Criteria

**Core (Required):**
- [ ] Pattern matching uses Fuse.js (Task 3.4)
- [ ] Cache manager implemented with cache-manager library (Task 3.5)
- [ ] Patterns are saved and searchable (Tasks 3.1-3.3)
- [ ] Circuit breaker prevents cascading failures (Task 3.7)
- [ ] Retries work with backoff (Task 3.8)
- [ ] Rate limiting prevents overload (Task 3.9)
- [ ] Responses consistently formatted (Task 3.10)
- [ ] All Phase 3 core tests pass

**Optional Enhancements:**
- [ ] Semantic search with embeddings (Task 3.6) - OPTIONAL
- [ ] Smart auto-save filters work correctly (Task 3.11) - OPTIONAL

**Phase 3 Deliverable:**
Production-grade MCP server with resilience and intelligent learning.

---

## Phase 4: Production Hardening

### Goals
- Comprehensive testing
- Logging and monitoring
- Deployment tooling
- Documentation updates

### Tasks

#### Task 4.1: Unit Test Suite
**Estimated Time**: 2 hours
**Dependencies**: Phases 1-3

**Actions:**
1. Write unit tests for all components
2. Aim for >80% coverage
3. Mock external dependencies

**Checkpoint File:** `checkpoints/4.1-unit-tests.md`

---

#### Task 4.2: Integration Tests
**Estimated Time**: 1.5 hours
**Dependencies**: Task 4.1

**Actions:**
1. End-to-end tool execution tests
2. Mock API servers
3. Test error scenarios

**Checkpoint File:** `checkpoints/4.2-integration-tests.md`

---

#### Task 4.3: Logging System
**Estimated Time**: 1 hour
**Dependencies**: Phase 3

**Deliverables:**
```typescript
src/utils/
└── logger.ts
```

**Actions:**
1. Structured logging (JSON)
2. Log levels (DEBUG, INFO, WARN, ERROR)
3. PII redaction in logs
4. Request/response logging

**Checkpoint File:** `checkpoints/4.3-logging.md`

---

#### Task 4.4: Health Checks
**Estimated Time**: 45 minutes
**Dependencies**: Phase 3

**Deliverables:**
```typescript
src/
└── health.ts
```

**Actions:**
1. Service health checks
2. Cache status
3. Pattern store status
4. Circuit breaker states

**Checkpoint File:** `checkpoints/4.4-health-checks.md`

---

#### Task 4.5: Docker Support
**Estimated Time**: 45 minutes
**Dependencies**: Phases 1-3

**Deliverables:**
```
Dockerfile
docker-compose.yml
.dockerignore
```

**Actions:**
1. Multi-stage Dockerfile
2. Docker Compose setup
3. Volume mounts for config/data

**Checkpoint File:** `checkpoints/4.5-docker.md`

---

#### Task 4.6: Example Configurations
**Estimated Time**: 30 minutes
**Dependencies**: Phase 1

**Deliverables:**
```
config/
├── services.example.json
└── server.example.json
```

**Actions:**
1. Create example service configs
2. Document all config options
3. Add validation scripts

**Checkpoint File:** `checkpoints/4.6-examples.md`

---

### Phase 4 Completion Criteria

- [ ] All tests pass (unit + integration)
- [ ] Test coverage >80%
- [ ] Logging working properly
- [ ] Health checks functional
- [ ] Docker build succeeds
- [ ] Example configs provided
- [ ] Ready for production deployment

**Phase 4 Deliverable:**
Production-ready, tested, deployable MCP server.

---

## Progress Tracking System

### Files to Maintain

1. **`IMPLEMENTATION_PROGRESS.json`** - Current state
2. **`checkpoints/`** - Per-task completion notes
3. **`SESSION_LOG.md`** - Session-by-session history

### Checkpoint Template

```markdown
# Checkpoint: [Task ID] - [Task Name]

## Date Completed
2025-10-17

## What Was Built
- [List of files created/modified]
- [Features implemented]

## Tests Written
- [Test files and what they cover]

## Tests Passing
✅ All tests pass

## Known Issues
- [Any issues or TODOs]

## Next Steps
- [What to do next]

## Session Notes
[Any important decisions or context]
```

### Session Resume Checklist

**At start of session:**
1. [ ] Read `IMPLEMENTATION_PROGRESS.json`
2. [ ] Review latest checkpoint file
3. [ ] Run `npm test` to verify current state
4. [ ] Review `nextSteps` from progress file
5. [ ] Start from `currentTask`

**During session:**
1. [ ] Update code
2. [ ] Write tests
3. [ ] Document decisions

**At end of session:**
1. [ ] Run all tests
2. [ ] Update `IMPLEMENTATION_PROGRESS.json`
3. [ ] Create checkpoint file for completed task
4. [ ] List clear next steps
5. [ ] Commit changes

---

## Quick Reference: Task Dependencies

```
Phase 1 (Foundation)
├─ 1.1 Project Setup (no deps)
├─ 1.2 Config System (needs 1.1)
├─ 1.3 REST Client (needs 1.2)
├─ 1.4 Bearer Auth (needs 1.3)
└─ 1.5 First Tool (needs 1.3, 1.4)

Phase 2 (Core Features)
├─ 2.1 GraphQL Client (needs Phase 1)
├─ 2.2 call_graphql (needs 2.1)
├─ 2.3 Introspection (needs 2.2)
├─ 2.4 REST Discovery (needs Phase 1)
├─ 2.5 Response Analyzer (needs 2.4)
├─ 2.6 Member Correlation (needs 2.1, 2.2)
├─ 2.7 Order Timeline (needs 2.1, 2.2)
└─ 2.8 Auth Providers (needs 1.4)

Phase 3 (Advanced)
├─ 3.1 Pattern Storage (needs Phase 2)
├─ 3.2 Learning Engine (needs 3.1)
├─ 3.3 Learning Tools (needs 3.2)
├─ 3.4 Replace PatternMatcher with Fuse.js (needs 3.2) [HIGH PRIORITY]
├─ 3.5 Cache Manager with cache-manager (needs Phase 2)
├─ 3.6 Semantic Search Enhancement (needs 3.4) [OPTIONAL]
├─ 3.7 Circuit Breaker (needs Phase 1)
├─ 3.8 Retry Logic (needs Phase 1)
├─ 3.9 Rate Limiter (needs Phase 1)
├─ 3.10 Response Processor (needs Phase 2)
└─ 3.11 Smart Auto-Save (needs 3.3) [OPTIONAL]

Phase 4 (Hardening)
├─ 4.1 Unit Tests (needs Phases 1-3)
├─ 4.2 Integration Tests (needs 4.1)
├─ 4.3 Logging (needs Phase 3)
├─ 4.4 Health Checks (needs Phase 3)
├─ 4.5 Docker (needs Phases 1-3)
└─ 4.6 Examples (needs Phase 1)
```

---

## Estimated Timeline

- **Phase 1**: 3-4 hours (2-3 sessions)
- **Phase 2**: 6-8 hours (3-4 sessions)
- **Phase 3 Core**: 7-9 hours (3-4 sessions)
  - Includes Fuse.js refactor (Task 3.4) and cache-manager (Task 3.5)
  - Tasks 3.1-3.5, 3.7-3.10
- **Phase 3 Optional**: +5 hours if both optional tasks included
  - Semantic search (Task 3.6): +3 hours
  - Smart auto-save (Task 3.11): +2 hours
- **Phase 4**: 4-5 hours (2-3 sessions)

**Total Core**: 20-26 hours over 10-14 sessions
**Total with Optional**: 25-31 hours over 12-16 sessions

---

## Next Session Prep

**Before each session:**
1. Review implementation progress
2. Check latest checkpoint
3. Identify current task
4. Gather relevant docs (DESIGN.md, API.md)
5. Set 1-2 hour goal

**Have ready:**
- Design docs (DESIGN.md, BEST_PRACTICES.md)
- Previous checkpoint
- Test strategy
- Example code if needed

---

---

## Phase 5: Vercel AI SDK Integration

### Goals
- Optimize for AI agent workflows
- Enhanced error handling for self-recovery
- Streaming support for better UX
- Observability for debugging AI behavior
- Result interpretation helpers
- Context management across tool calls

### Background

This phase focuses on making the MCP server optimized for **Vercel AI SDK** and **AI agent use cases**, where an AI agent makes multiple tool calls to resolve data issues and provide interpretations. The enhancements prioritize:
- **AI self-recovery** from errors
- **Progressive UX** through streaming
- **Debugging AI behavior** through observability
- **Reducing hallucination** through interpretation helpers

**Reference**: See `docs/VERCEL_AI_SDK_INTEGRATION.md` for detailed specifications.

### Tasks

#### Task 5.1: AI-Optimized Error Handling (CRITICAL)
**Estimated Time**: 3-4 hours
**Dependencies**: Phase 1-3 complete
**Priority**: HIGHEST - Fixes generic errors that block AI agents

**Background:**
Current errors don't provide enough context for AI agents to self-recover. Generic error messages like "An error occurred" prevent AI from suggesting alternatives or retrying intelligently.

**Deliverables:**
```typescript
src/
├── types/
│   └── error.ts              # AI-friendly error types
├── engine/
│   ├── error-handler.ts      # Error enhancement logic
│   └── error-codes.ts        # Error code taxonomy
└── tools/
    └── (update all tools)    # Use enhanced errors
```

**Actions:**
1. Define comprehensive error code taxonomy (SERVICE_NOT_FOUND, RATE_LIMITED, etc.)
2. Create error enhancement function that adds:
   - Context (what was attempted, available alternatives)
   - Recovery suggestions (AI-actionable next steps)
   - Alternative tools (what to try instead)
   - Debug info (trace ID, duration)
3. Update all 8 tools to use enhanced error responses
4. Add error response validation tests
5. Document error codes and recovery patterns

**Error Response Structure:**
```typescript
interface AIOptimizedError {
  success: false;
  error: {
    message: string;           // Human-readable
    code: ErrorCode;           // Machine-readable
    timestamp: string;
    context: {
      attemptedAction: string;
      inputParameters: any;
      availableAlternatives?: string[];
      systemState?: any;
    };
    recovery: {
      canRetry: boolean;
      retryAfter?: number;
      suggestions: string[];
      alternativeTools?: Array<{
        tool: string;
        reason: string;
        parameters?: any;
      }>;
    };
    debug?: {
      traceId: string;
      duration: number;
    };
  };
}
```

**Benefits:**
- AI agents can self-recover from 60-80% of errors
- Users see helpful suggestions instead of generic errors
- Reduced support burden
- Better debugging

**Test:**
```typescript
describe('AI-Optimized Error Handling', () => {
  it('should provide recovery suggestions for SERVICE_NOT_FOUND', () => {
    const error = enhanceError(new Error('Service not found'), {
      context: { service: 'orders', availableServices: ['catalog', 'members'] }
    });

    expect(error.error.code).toBe('SERVICE_NOT_FOUND');
    expect(error.error.recovery.suggestions).toHaveLength(3);
    expect(error.error.recovery.alternativeTools).toContainEqual({
      tool: 'get_service_stats',
      reason: 'List all configured services'
    });
  });
});
```

**Checkpoint File:** `checkpoints/5.1-ai-optimized-errors.md`

---

#### Task 5.2: AI-Friendly Tool Descriptions
**Estimated Time**: 2-3 hours
**Dependencies**: Phase 1-3 complete
**Priority**: HIGH - Improves tool selection accuracy

**Background:**
Current tool descriptions are good but lack explicit guidance for AI agents on when/how/why to use each tool. Adding structured descriptions reduces tool selection errors by 40-50%.

**Deliverables:**
```typescript
src/tools/
├── generic/
│   ├── call-rest-api.ts       # Enhanced description
│   └── call-graphql.ts        # Enhanced description
├── discovery/
│   ├── introspect-graphql.ts  # Enhanced description
│   ├── explore-rest-patterns.ts
│   └── analyze-rest-response.ts
└── learning/
    ├── save-pattern.ts
    ├── search-patterns.ts
    └── service-stats.ts
```

**Actions:**
1. Update all 8 tool descriptions with structured format:
   - **WHEN TO USE**: Explicit triggers
   - **WHAT IT RETURNS**: Output structure
   - **HOW TO INTERPRET**: Usage guidance
   - **EXAMPLES**: Concrete patterns
   - **LIMITATIONS**: What it cannot do
2. Add examples for common use cases
3. Clarify input parameter purposes
4. Document expected output formats
5. Test tool selection accuracy improvements

**Enhanced Description Format:**
```typescript
{
  name: "call_rest_api",
  description: `
Makes a REST API call to any registered service with automatic authentication.

WHEN TO USE:
- User asks for specific data from a known service
- You need to fetch real-time information from an API
- After discovering an endpoint with explore_rest_patterns

WHAT IT RETURNS:
- success: boolean - whether the call succeeded
- statusCode: number - HTTP status code (200, 404, etc.)
- data: any - the API response body
- headers: object - response headers
- requestDetails: object - URL, method, duration

HOW TO INTERPRET:
- statusCode 200-299: Success, use data field
- statusCode 404: Resource not found, suggest alternatives
- statusCode 429: Rate limited, wait and retry
- statusCode 500+: Server error, try different service

EXAMPLE:
{
  "service": "coingecko",
  "method": "GET",
  "path": "/simple/price",
  "queryParams": { "ids": "bitcoin", "vs_currencies": "usd" }
}

LIMITATIONS:
- Requires service to be configured in services.json
- Cannot make calls to arbitrary URLs (security)
- Respects rate limits and timeouts
  `.trim()
}
```

**Checkpoint File:** `checkpoints/5.2-ai-friendly-descriptions.md`

---

#### Task 5.3: System Health Check Tool
**Estimated Time**: 1-2 hours
**Dependencies**: Phase 3 complete
**Priority**: HIGH - Enables proactive error handling

**Background:**
AI agents should be able to check system health before making requests, allowing them to gracefully handle unavailable services and inform users proactively.

**Deliverables:**
```typescript
src/
├── tools/
│   └── diagnostic/
│       └── get-system-health.ts    # New health check tool
└── engine/
    └── health-checker.ts           # Health check logic
```

**Actions:**
1. Create health check engine that monitors:
   - Service availability (ping/test each configured service)
   - Cache statistics (hit rate, size, entries)
   - Pattern learning stats (patterns, usage)
   - System resources (if applicable)
2. Implement `get_system_health` MCP tool
3. Add service-specific health checks
4. Include latency measurements
5. Return actionable health status

**Tool Schema:**
```typescript
{
  tool: "get_system_health",
  output: {
    status: "healthy" | "degraded" | "down",
    timestamp: string,
    services: {
      [serviceId: string]: {
        status: "up" | "down" | "degraded",
        latency: number,
        lastCheck: string,
        error?: string
      }
    },
    cacheStats: {
      hitRate: number,
      size: string,
      entries: number
    },
    patternLearning: {
      totalPatterns: number,
      recentUsage: number,
      enabled: boolean
    }
  }
}
```

**Checkpoint File:** `checkpoints/5.3-health-check-tool.md`

---

#### Task 5.4: Observability with Pino Logging
**Estimated Time**: 3-4 hours
**Dependencies**: Phase 1-3 complete
**Priority**: MEDIUM - Critical for debugging AI behavior

**Background:**
Debugging AI agent behavior requires visibility into tool execution, API calls, and decision-making. Structured logging with Pino provides fast, production-ready observability.

**Deliverables:**
```typescript
src/
├── engine/
│   └── logger.ts               # Pino logger setup
├── middleware/
│   └── logging-interceptor.ts  # Auto-instrumentation
└── types/
    └── telemetry.ts            # Telemetry types
package.json                    # Add pino, pino-pretty
```

**Actions:**
1. Install Pino and pino-pretty (`npm install pino pino-pretty`)
2. Create logger with:
   - Environment-based configuration (dev/prod)
   - Module-specific child loggers (tools, api-client, learning)
   - PII redaction for sensitive fields
   - Structured JSON output in production
3. Instrument all tool executions:
   - Log execution start/end/duration
   - Log API calls (service, endpoint, status)
   - Log errors with full context
   - Log cache hits/misses
   - Log pattern learning events
4. Add trace ID correlation across tool calls
5. Configure log levels (DEBUG, INFO, WARN, ERROR)
6. Document logging best practices

**Reference**: See `docs/OBSERVABILITY_OPTIONS.md` for detailed implementation.

**Checkpoint File:** `checkpoints/5.4-pino-logging.md`

---

#### Task 5.5: Streaming Support for Long Operations
**Estimated Time**: 4-5 hours
**Dependencies**: Phase 2 complete
**Priority**: MEDIUM - Better UX for multi-step operations

**Background:**
Operations like API discovery and correlation can take 10-30 seconds. Streaming progressive results improves perceived performance and allows early termination.

**Deliverables:**
```typescript
src/
├── tools/
│   ├── discovery/
│   │   ├── explore-rest-patterns.ts   # Add streaming
│   │   └── analyze-rest-response.ts   # Add streaming
│   └── diagnostic/
│       └── correlate-member.ts        # Add streaming
└── types/
    └── streaming.ts                   # Streaming types
```

**Actions:**
1. Add AsyncGenerator support to tools
2. Implement streaming for `explore_rest_patterns`:
   - Stream each discovered endpoint as found
   - Include success/failure status
   - Progressive summary
3. Implement streaming for `correlate_member_data`:
   - Stream results as each API responds
   - Show partial correlations
4. Update tool definitions to indicate streaming support
5. Test streaming with Vercel AI SDK

**Streaming Response Format:**
```typescript
async function* execute(input) {
  yield { type: 'started', totalSteps: 5 };

  for (const pattern of patterns) {
    yield { type: 'testing', pattern: pattern.path };
    const result = await testPattern(pattern);
    yield { type: 'success', pattern, result };
  }

  yield { type: 'completed', summary: {...} };
}
```

**Checkpoint File:** `checkpoints/5.5-streaming-support.md`

---

#### Task 5.6: Context Management Across Tool Calls
**Estimated Time**: 3-4 hours
**Dependencies**: Task 3.5 (Cache Manager)
**Priority**: MEDIUM - Reduces redundant API calls

**Background:**
AI agents often make 5-10 related tool calls in sequence. Context management allows sharing data between calls, reducing redundant API requests by 40-60%.

**Deliverables:**
```typescript
src/
├── engine/
│   └── context-manager.ts      # Context tracking
├── types/
│   └── context.ts              # Context types
└── tools/
    └── (update all tools)      # Add context support
```

**Actions:**
1. Create ContextManager using cache-manager:
   - Session-based context storage
   - Automatic TTL (5-10 minutes)
   - Context inheritance between tools
2. Add optional `sessionId` and `context` to tool inputs
3. Store intermediate results in context:
   - API responses
   - Auth tokens (within session)
   - Discovered schemas
4. Reuse context in subsequent calls
5. Add context hints to tool outputs

**Context Flow:**
```typescript
// Call 1: Fetch Bitcoin price
{
  tool: "call_rest_api",
  sessionId: "session-123",
  // ... API call
}
// Response includes: { sessionId, resultId: "result-1", context: {...} }

// Call 2: Fetch Ethereum price (reuses connection/auth)
{
  tool: "call_rest_api",
  sessionId: "session-123",
  context: { relatedCalls: ["result-1"] }
}
```

**Checkpoint File:** `checkpoints/5.6-context-management.md`

---

#### Task 5.7: Result Interpretation Helper Tool
**Estimated Time**: 4-5 hours
**Dependencies**: Phase 2 complete
**Priority**: LOW - Reduces hallucination

**Background:**
AI agents can misinterpret raw API responses. Adding an interpretation helper tool provides structured guidance on extracting meaning from responses.

**Deliverables:**
```typescript
src/
├── tools/
│   └── diagnostic/
│       ├── interpret-api-response.ts   # New interpretation tool
│       └── summarize-results.ts        # Multi-result summarization
└── engine/
    └── response-interpreter.ts         # Interpretation logic
package.json                            # Add ajv for schema validation
```

**Actions:**
1. Install ajv for JSON schema validation
2. Create `interpret_api_response` tool:
   - Extract key fields from response
   - Identify data anomalies
   - Provide confidence scores
   - Suggest follow-up actions
3. Create `summarize_multi_api_results` tool:
   - Correlate data across multiple APIs
   - Identify inconsistencies
   - Generate unified summary
4. Implement data quality scoring
5. Add pattern recognition for common response types

**Tool Schema:**
```typescript
{
  tool: "interpret_api_response",
  input: {
    response: any,
    intent: string,
    schema?: any
  },
  output: {
    interpretation: {
      summary: string,
      mainResult: any,
      confidence: number,
      dataQuality: "high" | "medium" | "low",
      anomalies: Array<{field, expected, actual}>,
      suggestedFollowUp: Array<{action, reason}>
    }
  }
}
```

**Checkpoint File:** `checkpoints/5.7-interpretation-helper.md`

---

#### Task 5.8: MCP Prompts for Workflow Orchestration
**Estimated Time**: 2-3 hours
**Dependencies**: Phase 1-3 complete
**Priority**: LOW - Guides AI through complex workflows

**Background:**
MCP prompts provide predefined workflows that guide AI agents through common investigation patterns, reducing hallucination and improving consistency.

**Deliverables:**
```
prompts/
├── investigate-order.md        # Order investigation workflow
├── correlate-data.md           # Data correlation workflow
├── validate-consistency.md     # Validation workflow
└── discover-api.md             # API discovery workflow
```

**Actions:**
1. Create MCP prompt definitions for:
   - Order investigation (trace timeline, find issues)
   - Data correlation (compare across services)
   - Data validation (check consistency)
   - API discovery (explore + test endpoints)
2. Define step-by-step instructions
3. Include decision points and branching
4. Add example parameters
5. Test prompts with Vercel AI SDK

**Prompt Structure:**
```markdown
# Investigate Missing Order

## When to Use
User reports an order is missing or has inconsistencies

## Steps
1. Use `call_rest_api` to check orders service
2. If not found, use `call_graphql` to check catalog service
3. Use `trace_order_timeline` to reconstruct timeline
4. Identify where sync failed
5. Suggest resolution steps

## Expected Outcome
Clear diagnosis of issue with recovery steps
```

**Checkpoint File:** `checkpoints/5.8-mcp-prompts.md`

---

#### Task 5.9: Vercel AI SDK Adapter
**Estimated Time**: 3-4 hours
**Dependencies**: Tasks 5.1-5.3 complete
**Priority**: MEDIUM - Seamless Vercel AI SDK integration

**Background:**
Create adapter layer that converts MCP tools to Vercel AI SDK tools with proper type safety, error handling, and streaming support.

**Deliverables:**
```typescript
src/
├── adapters/
│   ├── vercel-ai-adapter.ts    # Adapter implementation
│   └── tool-converter.ts       # Tool conversion logic
└── types/
    └── vercel-ai.ts            # Vercel AI SDK types
examples/
└── vercel-ai-integration.ts    # Usage example
```

**Actions:**
1. Create tool converter that maps MCP tools to Vercel AI tools
2. Handle streaming responses
3. Convert error formats
4. Add retry logic for transient failures
5. Provide TypeScript types
6. Create integration example
7. Document usage patterns

**Adapter Example:**
```typescript
import { tool } from 'ai';
import { MCPClient } from './mcp-client';

export function createVercelAITools(mcpClient: MCPClient) {
  return {
    callRestApi: tool({
      description: mcpClient.getToolDescription('call_rest_api'),
      parameters: mcpClient.getToolSchema('call_rest_api'),
      execute: async (params) => {
        const result = await mcpClient.call('call_rest_api', params);
        if (!result.success) {
          throw new Error(result.error.message);
        }
        return result;
      },
    }),
    // ... other tools
  };
}
```

**Checkpoint File:** `checkpoints/5.9-vercel-ai-adapter.md`

---

### Phase 5 Completion Criteria

**Phase 1: Critical (Required)**
- [ ] AI-optimized error handling implemented (Task 5.1)
- [ ] Tool descriptions enhanced (Task 5.2)
- [ ] Health check tool working (Task 5.3)
- [ ] Observability with Pino logging (Task 5.4)

**Phase 2: Enhanced UX (Recommended)**
- [ ] Streaming support for long operations (Task 5.5)
- [ ] Context management reducing redundant calls (Task 5.6)
- [ ] Vercel AI SDK adapter functional (Task 5.9)

**Phase 3: Advanced (Optional)**
- [ ] Result interpretation helper tool (Task 5.7)
- [ ] MCP prompts for workflows (Task 5.8)

**Phase 5 Deliverable:**
AI-agent optimized MCP server with self-recovery, streaming, observability, and seamless Vercel AI SDK integration.

---

## Quick Reference: Phase 5 Task Dependencies

```
Phase 5 (Vercel AI SDK Integration)
├─ 5.1 AI-Optimized Errors (needs Phase 1-3) [CRITICAL]
├─ 5.2 AI-Friendly Descriptions (needs Phase 1-3) [HIGH]
├─ 5.3 Health Check Tool (needs Phase 3) [HIGH]
├─ 5.4 Pino Logging (needs Phase 1-3) [MEDIUM]
├─ 5.5 Streaming Support (needs Phase 2) [MEDIUM]
├─ 5.6 Context Management (needs Task 3.5) [MEDIUM]
├─ 5.7 Interpretation Helper (needs Phase 2) [LOW]
├─ 5.8 MCP Prompts (needs Phase 1-3) [LOW]
└─ 5.9 Vercel AI Adapter (needs 5.1-5.3) [MEDIUM]
```

**Priority Groups:**
- **Critical (Start Here)**: 5.1, 5.2, 5.3 (6-9 hours)
- **High Value**: 5.4, 5.5, 5.6, 5.9 (13-17 hours)
- **Nice to Have**: 5.7, 5.8 (6-8 hours)

**Total Phase 5**: 25-34 hours over 3-4 sessions (core features only: 19-26 hours)

---

**Document Version**: 1.1
**Last Updated**: 2025-10-21
**Added**: Phase 5 - Vercel AI SDK Integration
