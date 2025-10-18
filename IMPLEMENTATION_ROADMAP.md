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

#### Task 3.4: Cache Manager
**Estimated Time**: 1.5 hours
**Dependencies**: Phase 2

**Deliverables:**
```typescript
src/engine/
└── cache-manager.ts
```

**Actions:**
1. Create CacheStore interface
2. Implement memory cache
3. Schema caching
4. TTL management
5. Cache invalidation

**Checkpoint File:** `checkpoints/3.4-cache-manager.md`

---

#### Task 3.5: Circuit Breaker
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

**Checkpoint File:** `checkpoints/3.5-circuit-breaker.md`

---

#### Task 3.6: Retry Logic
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

**Checkpoint File:** `checkpoints/3.6-retry-logic.md`

---

#### Task 3.7: Rate Limiter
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

**Checkpoint File:** `checkpoints/3.7-rate-limiter.md`

---

#### Task 3.8: Response Processor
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

**Checkpoint File:** `checkpoints/3.8-response-processor.md`

---

#### Task 3.9: Smart Auto-Save with Filtering
**Estimated Time**: 2 hours
**Dependencies**: Task 3.3 (Learning Tools)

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

**Checkpoint File:** `checkpoints/3.9-smart-auto-save.md`

---

### Phase 3 Completion Criteria

- [ ] Patterns are saved and searchable
- [ ] Smart auto-save filters work correctly (optional)
- [ ] Schema caching works
- [ ] Circuit breaker prevents cascading failures
- [ ] Retries work with backoff
- [ ] Rate limiting prevents overload
- [ ] Responses consistently formatted
- [ ] All Phase 3 tests pass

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
├─ 3.4 Cache Manager (needs Phase 2)
├─ 3.5 Circuit Breaker (needs Phase 1)
├─ 3.6 Retry Logic (needs Phase 1)
├─ 3.7 Rate Limiter (needs Phase 1)
├─ 3.8 Response Processor (needs Phase 2)
└─ 3.9 Smart Auto-Save (needs 3.3) [OPTIONAL]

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
- **Phase 3**: 5-7 hours (2-3 sessions) + 2 hours if Task 3.9 included
- **Phase 4**: 4-5 hours (2-3 sessions)

**Total**: 18-24 hours over 9-13 sessions (20-26 hours with Task 3.9)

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

**Document Version**: 1.0
**Last Updated**: 2025-10-17
