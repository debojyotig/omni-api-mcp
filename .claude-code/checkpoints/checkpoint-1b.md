# Checkpoint 1B: Service Matter Expert (SME) System

## Status: Not Started

## Context

**What**: Implement the Service Matter Expert (SME) System to transform omni-api-mcp from a generic API client into an intelligent, service-specific expert using the existing DataDog knowledge base.

**Why**: The DataDog knowledge base already exists (2,442 lines of structured YAML/JSON), but lacks the code to use it. The SME System will provide proactive query guidance, validation, error correction, and intelligent suggestions - dramatically improving user experience.

**Reference**:
- `docs/features/FEATURE_SERVICE_SME_SYSTEM.md` - Complete SME system design
- `knowledge/datadog/` - Existing knowledge base (service.yaml, endpoints.yaml, query-syntax.yaml, filters.yaml, examples.yaml, schemas/)

## What Already Exists ✅

**DataDog Knowledge Base** (`knowledge/datadog/`):
- ✅ `service.yaml` - 117 lines (service metadata, auth, rate limits)
- ✅ `endpoints.yaml` - 440 lines (complete API endpoint specifications)
- ✅ `query-syntax.yaml` - 478 lines (metrics and APM query language rules)
- ✅ `filters.yaml` - 473 lines (pre-built filter patterns organized by category)
- ✅ `examples.yaml` - 545 lines (common use cases with working examples)
- ✅ `schemas/timeseries-request.json` - 170 lines (JSON schema for v2 timeseries)
- ✅ `schemas/spans-search.json` - 219 lines (JSON schema for APM spans)

**Total**: 2,442 lines of structured knowledge ready to be used

## Prerequisites

- [x] Checkpoint 1A complete (Response Size Management)
- [x] DataDog knowledge base complete (`knowledge/datadog/`)
- [x] Tests passing: `npm test` ✓
- [x] TypeScript compiles: `npm run build` ✓

## Tasks (Test-Driven Development)

### Task 1: Setup & Knowledge Base Loader ⏳
**Goal**: Implement YAML/JSON loader to read knowledge base files

**Estimated Duration**: 1-2 days

**Files to Create**:
- `src/sme/types.ts` - TypeScript interfaces for knowledge base structures
- `src/sme/loader.ts` - Knowledge base loader with caching
- `tests/unit/sme/loader.test.ts` - Test suite (15-20 tests)

**Implementation Steps**:

1. **Add dependency**:
   ```bash
   npm install js-yaml
   npm install --save-dev @types/js-yaml
   ```

2. **Create TypeScript interfaces** (`src/sme/types.ts`):
   ```typescript
   export interface ServiceMetadata {
     id: string;
     name: string;
     description: string;
     documentation: string;
     versions: string[];
     authentication: AuthenticationConfig;
     rate_limiting: RateLimitConfig;
     base_urls?: Record<string, string>;
   }

   export interface AuthenticationConfig {
     type: 'headers' | 'bearer' | 'basic' | 'oauth2';
     required: HeaderConfig[];
     optional?: HeaderConfig[];
   }

   export interface EndpointSpec {
     id: string;
     version: string;
     method: string;
     path: string;
     category: string;
     description: string;
     permissions?: string[];
     parameters: ParameterSpec;
     examples?: EndpointExample[];
   }

   export interface QueryLanguage {
     name: string;
     description: string;
     aggregation_functions?: FunctionSpec[];
     tag_filtering?: TagFilteringRules;
     comparison_operators?: OperatorSpec[];
     boolean_operators?: OperatorSpec[];
   }

   export interface FilterPattern {
     category: string;
     description: string;
     syntax: string;
     applies_to?: string[];
     examples: FilterExample[];
   }

   export interface KnowledgeBase {
     service: ServiceMetadata;
     endpoints: EndpointSpec[];
     queryLanguages: Record<string, QueryLanguage>;
     filterPatterns: Record<string, FilterPattern>;
     useCases: UseCase[];
     schemas: Record<string, any>;
   }
   ```

3. **Implement KnowledgeBaseLoader** (`src/sme/loader.ts`):
   ```typescript
   export class KnowledgeBaseLoader {
     private cache: Map<string, KnowledgeBase>;

     constructor(private knowledgeBasePath: string = './knowledge') {}

     async loadService(serviceId: string): Promise<KnowledgeBase> {
       // Load and cache all YAML/JSON files
       // Validate structure with ajv
       // Return parsed knowledge base
     }

     private async loadYaml(filePath: string): Promise<any> {}
     private async loadJson(filePath: string): Promise<any> {}
     private validateStructure(data: any): boolean {}
   }
   ```

4. **Write tests** (`tests/unit/sme/loader.test.ts`):
   - Load valid DataDog knowledge base
   - Handle missing files gracefully
   - Validate YAML structure
   - Cache effectiveness (load once, serve from cache)
   - Error handling (invalid YAML, missing required fields)
   - Load multiple services
   - Schema validation with ajv

**Acceptance Criteria**:
- [ ] 15+ tests passing
- [ ] Can load all DataDog knowledge base files
- [ ] TypeScript interfaces match knowledge base structure
- [ ] Caching works (no duplicate file reads)
- [ ] Validation errors are clear and actionable

**Commands**:
```bash
# Add dependency
npm install js-yaml
npm install --save-dev @types/js-yaml

# Create directory
mkdir -p src/sme tests/unit/sme

# Run tests
npm test -- loader.test.ts

# Commit
git add src/sme/ tests/unit/sme/
git commit -m "feat: implement knowledge base loader [Checkpoint 1B.1]"
```

---

### Task 2: Query Validator ⏳
**Goal**: Validate query syntax against knowledge base rules

**Estimated Duration**: 2-3 days

**Files to Create**:
- `src/sme/validator.ts` - Query syntax validator
- `src/sme/query-parser.ts` - Parse and tokenize queries
- `tests/unit/sme/validator.test.ts` - Test suite (25-30 tests)

**Implementation Steps**:

1. **Implement QueryParser** (`src/sme/query-parser.ts`):
   ```typescript
   export class QueryParser {
     parseMetricsQuery(query: string): ParsedMetricsQuery {
       // Parse: "avg:system.cpu.user{env:prod,service:api}"
       // Extract: aggregation, metric, tags
     }

     parseApmQuery(query: string): ParsedApmQuery {
       // Parse: "service:api env:production @http.status_code:>=500"
       // Extract: attributes, operators, values
     }

     tokenize(query: string): Token[] {}
   }
   ```

2. **Implement QueryValidator** (`src/sme/validator.ts`):
   ```typescript
   export interface ValidationError {
     field: string;
     error: string;
     suggestion: string;
     correctedQuery?: string;
     severity: 'critical' | 'warning' | 'info';
   }

   export interface ValidationResult {
     valid: boolean;
     errors: ValidationError[];
     warnings: ValidationError[];
     correctedQuery?: string;
   }

   export class QueryValidator {
     constructor(private knowledgeBase: KnowledgeBase) {}

     validateMetricsQuery(query: string): ValidationResult {
       // Validate aggregation function exists
       // Validate tag syntax (AND, OR, NOT operators)
       // Check for common errors (missing :, wrong operators)
       // Suggest corrections
     }

     validateApmQuery(query: string): ValidationResult {
       // Check @ prefix for custom attributes
       // Validate comparison operators (:, :>, :<, :>=, :<=, :!=)
       // Validate boolean logic (AND, OR, NOT)
       // Check reserved attributes (service, env, status)
       // Suggest corrections
     }
   }
   ```

3. **Error Detection & Correction**:
   - Missing `:` operator → `service=api` should be `service:api`
   - Missing `@` prefix → `http.status_code:500` should be `@http.status_code:500`
   - Invalid operator → `@duration=>1000` should be `@duration:>1000`
   - Wrong boolean syntax → `service:api AND env:prod` should be `service:api env:prod`
   - Invalid tag syntax → `{env:prod;service:api}` should be `{env:prod,service:api}`

4. **Write tests** (`tests/unit/sme/validator.test.ts`):
   - Valid metrics queries
   - Valid APM queries
   - Invalid operator usage (detect and correct)
   - Missing @ prefix (detect and suggest)
   - Invalid tag syntax (detect and fix)
   - Complex boolean logic validation
   - Reserved vs custom attributes
   - Operator precedence
   - Edge cases (empty query, malformed syntax)

**Acceptance Criteria**:
- [ ] 25+ tests passing
- [ ] Validates metrics queries against query-syntax.yaml
- [ ] Validates APM queries against query-syntax.yaml
- [ ] Detects all common syntax errors
- [ ] Provides actionable correction suggestions
- [ ] Corrected queries are valid

**Commands**:
```bash
# Run tests
npm test -- validator.test.ts

# Commit
git add src/sme/validator.ts src/sme/query-parser.ts tests/unit/sme/validator.test.ts
git commit -m "feat: implement query validator with error correction [Checkpoint 1B.2]"
```

---

### Task 3: Smart Suggester ⏳
**Goal**: Generate query suggestions from natural language intent

**Estimated Duration**: 2-3 days

**Files to Create**:
- `src/sme/suggester.ts` - Intelligent query suggester
- `src/sme/intent-matcher.ts` - Match user intent to patterns
- `tests/unit/sme/suggester.test.ts` - Test suite (20-25 tests)

**Implementation Steps**:

1. **Implement IntentMatcher** (`src/sme/intent-matcher.ts`):
   ```typescript
   export class IntentMatcher {
     constructor(private knowledgeBase: KnowledgeBase) {}

     matchFilterPatterns(intent: string): FilterPattern[] {
       // Match intent keywords to filter patterns
       // "slow database" → by_latency, by_database
       // "errors" → by_error_status, by_http_status
       // Use fuzzy matching (existing PatternMatcher)
     }

     matchUseCases(intent: string): UseCase[] {
       // Match intent to pre-built use cases
       // Return ranked matches
     }
   }
   ```

2. **Implement QuerySuggester** (`src/sme/suggester.ts`):
   ```typescript
   export interface QuerySuggestion {
     rank: number;
     query: string;
     explanation: string;
     filters_used: Filter[];
     endpoint: string;
     example_request: any;
     confidence: number;
   }

   export class QuerySuggester {
     constructor(
       private knowledgeBase: KnowledgeBase,
       private intentMatcher: IntentMatcher
     ) {}

     suggestQueries(intent: string, options?: SuggestionOptions): QuerySuggestion[] {
       // 1. Match intent to filter patterns
       // 2. Match intent to use cases
       // 3. Generate query syntax from matched patterns
       // 4. Rank suggestions by relevance
       // 5. Create complete example requests
       // 6. Return top N suggestions
     }

     explainQuery(query: string): QueryExplanation {
       // Parse query and explain in plain English
       // "service:api @http.status_code:>=500" →
       // "Filter for service 'api' AND HTTP status code >= 500"
     }
   }
   ```

3. **Intent Matching Algorithm**:
   ```typescript
   // Keywords → Filter Patterns
   const keywords = extractKeywords(intent);
   // ["slow", "database", "production"]

   const patterns = matchPatterns(keywords, filterPatterns);
   // [{ pattern: "by_latency", score: 0.9 },
   //  { pattern: "by_database", score: 0.85 },
   //  { pattern: "by_environment", score: 0.6 }]

   const query = buildQuery(patterns);
   // "@peer.db.system:postgres @duration:>1000000000 env:production"
   ```

4. **Write tests** (`tests/unit/sme/suggester.test.ts`):
   - Intent → query generation
   - Filter pattern matching (fuzzy)
   - Use case matching
   - Ranking algorithm (confidence scores)
   - Multiple suggestions (top 5)
   - Query explanation (parse and describe)
   - Edge cases (no matches, ambiguous intent)
   - Complex intents (multiple conditions)

**Acceptance Criteria**:
- [ ] 20+ tests passing
- [ ] Generates valid queries from natural language
- [ ] Matches filter patterns correctly
- [ ] Ranks suggestions by relevance
- [ ] Explains queries in plain English
- [ ] Returns top 3-5 suggestions with confidence scores

**Commands**:
```bash
# Run tests
npm test -- suggester.test.ts

# Commit
git add src/sme/suggester.ts src/sme/intent-matcher.ts tests/unit/sme/suggester.test.ts
git commit -m "feat: implement smart query suggester [Checkpoint 1B.3]"
```

---

### Task 4: Enhanced MCP Tools ⏳
**Goal**: Create 4 new MCP tools for SME capabilities

**Estimated Duration**: 2-3 days

**Files to Create**:
- `src/tools/sme/validate-query.ts` - Query validation tool
- `src/tools/sme/suggest-query.ts` - Query suggestion tool
- `src/tools/sme/explain-query.ts` - Query explanation tool
- `src/tools/sme/get-service-capabilities.ts` - Service discovery tool
- `tests/unit/tools/sme/*.test.ts` - Test suites (20+ tests each)

**MCP Tools to Implement**:

#### 1. validate_query Tool

```typescript
export class ValidateQueryTool {
  static getDefinition() {
    return {
      name: 'validate_query',
      description: 'Validates query syntax before execution',
      inputSchema: {
        type: 'object',
        properties: {
          service: { type: 'string' },
          query: { type: 'string' },
          queryType: { enum: ['metrics', 'apm', 'logs'] }
        },
        required: ['service', 'query', 'queryType']
      }
    };
  }

  async execute(input: ValidateQueryInput): Promise<ValidationResult> {
    // Use QueryValidator to validate syntax
    // Return errors and corrections
  }
}
```

**Example Usage**:
```typescript
await mcp.callTool('validate_query', {
  service: 'datadog',
  query: 'service:api http.status_code:>=500', // Missing @
  queryType: 'apm'
});
// Returns: {
//   valid: false,
//   errors: [{
//     field: 'query',
//     error: 'Custom attribute missing @ prefix',
//     suggestion: 'Add @ prefix to custom attributes',
//     correctedQuery: 'service:api @http.status_code:>=500'
//   }]
// }
```

#### 2. suggest_query Tool

```typescript
export class SuggestQueryTool {
  static getDefinition() {
    return {
      name: 'suggest_query',
      description: 'Generates query suggestions from natural language intent',
      inputSchema: {
        type: 'object',
        properties: {
          service: { type: 'string' },
          intent: { type: 'string' },
          category: { type: 'string', enum: ['monitoring', 'performance', 'error', 'database'] }
        },
        required: ['service', 'intent']
      }
    };
  }

  async execute(input: SuggestQueryInput): Promise<QuerySuggestion[]> {
    // Use QuerySuggester to generate suggestions
    // Return ranked list with explanations
  }
}
```

**Example Usage**:
```typescript
await mcp.callTool('suggest_query', {
  service: 'datadog',
  intent: 'find slow database queries in production',
  category: 'performance'
});
// Returns: [{
//   rank: 1,
//   query: '@peer.db.system:postgres @duration:>1000000000 env:production',
//   explanation: 'Find PostgreSQL queries taking longer than 1 second in production',
//   filters_used: ['by_database', 'by_latency', 'by_environment'],
//   endpoint: 'search_spans',
//   example_request: { /* complete request body */ },
//   confidence: 0.95
// }]
```

#### 3. explain_query Tool

```typescript
export class ExplainQueryTool {
  static getDefinition() {
    return {
      name: 'explain_query',
      description: 'Explains what a query does in plain English',
      inputSchema: {
        type: 'object',
        properties: {
          service: { type: 'string' },
          query: { type: 'string' },
          queryType: { enum: ['metrics', 'apm', 'logs'] }
        },
        required: ['service', 'query']
      }
    };
  }

  async execute(input: ExplainQueryInput): Promise<QueryExplanation> {
    // Parse query and generate explanation
    // Describe filters, scope, expected results
  }
}
```

**Example Usage**:
```typescript
await mcp.callTool('explain_query', {
  service: 'datadog',
  query: 'service:api env:production @http.status_code:>=500'
});
// Returns: {
//   explanation: 'Filter for service "api" AND environment "production" AND HTTP status code >= 500',
//   filters: [
//     { type: 'service', value: 'api' },
//     { type: 'environment', value: 'production' },
//     { type: 'custom_attribute', name: 'http.status_code', operator: '>=', value: '500' }
//   ],
//   scope: 'Returns APM traces from the api service in production with server errors (5xx)',
//   estimated_volume: 'Medium (depends on error rate)'
// }
```

#### 4. get_service_capabilities Tool

```typescript
export class GetServiceCapabilitiesTool {
  static getDefinition() {
    return {
      name: 'get_service_capabilities',
      description: 'Discovers available endpoints, query types, and filters for a service',
      inputSchema: {
        type: 'object',
        properties: {
          service: { type: 'string' }
        },
        required: ['service']
      }
    };
  }

  async execute(input: { service: string }): Promise<ServiceCapabilities> {
    // Load knowledge base and return capabilities
  }
}
```

**Example Usage**:
```typescript
await mcp.callTool('get_service_capabilities', {
  service: 'datadog'
});
// Returns: {
//   endpoints: [
//     { id: 'query_timeseries', method: 'POST', path: '/api/v2/query/timeseries', category: 'metrics' },
//     { id: 'search_spans', method: 'POST', path: '/api/v2/spans/events/search', category: 'apm' }
//   ],
//   query_types: ['metrics', 'apm', 'logs'],
//   filter_patterns: [
//     { name: 'by_service', syntax: 'service:{name}', examples: [...] },
//     { name: 'by_http_status', syntax: '@http.status_code:{operator}{value}', examples: [...] }
//   ],
//   use_cases: [
//     { name: 'Monitor API errors', category: 'monitoring', description: '...' }
//   ]
// }
```

**Write Tests**:
- Test each tool with valid input
- Test error handling (invalid service, malformed queries)
- Test integration with underlying classes (validator, suggester)
- Test MCP tool registration
- Test tool descriptions and schemas

**Acceptance Criteria**:
- [ ] All 4 tools implemented
- [ ] 80+ tests passing (20+ per tool)
- [ ] Tools registered in tool registry
- [ ] Tools work end-to-end via MCP protocol
- [ ] Tool descriptions are clear and helpful

**Commands**:
```bash
# Create directory
mkdir -p src/tools/sme tests/unit/tools/sme

# Run tests
npm test -- tests/unit/tools/sme/

# Commit
git add src/tools/sme/ tests/unit/tools/sme/
git commit -m "feat: add SME MCP tools (validate, suggest, explain, capabilities) [Checkpoint 1B.4]"
```

---

### Task 5: Integration & Documentation ⏳
**Goal**: Integrate SME system with existing tools and write comprehensive documentation

**Estimated Duration**: 2 days

**Files to Modify**:
- `src/tools/generic/call-rest-api.ts` - Add optional pre-call validation
- `src/tools/registry.ts` - Register SME tools and SME system
- `src/index.ts` - Initialize SME system

**Files to Create**:
- `docs/api/SME_SYSTEM.md` - Complete API reference (400-500 lines)
- `docs/examples/sme-examples.md` - Usage examples
- `CHANGELOG.md` - Update with SME features

**Integration Steps**:

1. **Initialize SME System** (`src/index.ts`):
   ```typescript
   import { KnowledgeBaseLoader } from './sme/loader.js';
   import { QueryValidator } from './sme/validator.js';
   import { QuerySuggester } from './sme/suggester.js';

   // Initialize
   const kbLoader = new KnowledgeBaseLoader('./knowledge');
   const datadogKB = await kbLoader.loadService('datadog');
   const validator = new QueryValidator(datadogKB);
   const suggester = new QuerySuggester(datadogKB, ...);

   // Pass to tool registry
   toolRegistry = new ToolRegistry(
     clientManager,
     learningEngine,
     healthChecker,
     responseSizeManager,
     { knowledgeBase: datadogKB, validator, suggester } // SME system
   );
   ```

2. **Optional Validation in call_rest_api** (`src/tools/generic/call-rest-api.ts`):
   ```typescript
   // Before making API call, optionally validate query
   if (smeSystem && input.validateQuery) {
     const validation = await smeSystem.validator.validate(input.body.query);
     if (!validation.valid) {
       return {
         success: false,
         error: {
           message: 'Query validation failed',
           validation_errors: validation.errors,
           corrected_query: validation.correctedQuery
         }
       };
     }
   }
   ```

3. **Create API Documentation** (`docs/api/SME_SYSTEM.md`):
   - Architecture overview with diagram
   - KnowledgeBaseLoader API
   - QueryValidator API
   - QuerySuggester API
   - MCP tools documentation (all 4 tools)
   - Knowledge base structure reference
   - Adding new services guide (how to create knowledge base YAML files)
   - Usage examples (10+ examples)
   - Best practices
   - Troubleshooting

4. **Create Usage Examples** (`docs/examples/sme-examples.md`):
   - Example 1: Validate query before execution
   - Example 2: Get query suggestions from intent
   - Example 3: Explain an existing query
   - Example 4: Discover service capabilities
   - Example 5: Auto-correct common errors
   - Example 6: Build queries from natural language
   - Example 7: Integration with call_rest_api
   - Example 8: Create knowledge base for new service
   - Example 9: Use case-based query generation
   - Example 10: Complex multi-condition queries

5. **Update CHANGELOG.md**:
   ```markdown
   ## [Unreleased] - Added

   ### Service Matter Expert (SME) System

   - **Knowledge Base System** - Structured, declarative knowledge bases per service
     - Complete DataDog knowledge base (2,442 lines)
     - Service metadata, endpoints, query syntax, filters, use cases
     - JSON schemas for request/response validation

   - **Query Validator** - Validates queries before execution
     - Syntax validation for metrics and APM queries
     - Error detection with auto-correction suggestions
     - Custom attribute validation (@ prefix)
     - Boolean logic validation (AND, OR, NOT)

   - **Smart Query Suggester** - Generates queries from natural language
     - Intent matching to filter patterns
     - Use case matching with examples
     - Ranked suggestions with confidence scores
     - Complete request generation

   - **New MCP Tools**
     - `validate_query` - Validate query syntax
     - `suggest_query` - Generate queries from intent
     - `explain_query` - Explain query in plain English
     - `get_service_capabilities` - Discover service features

   - **Integration**
     - Optional validation in `call_rest_api`
     - Knowledge base loader with caching
     - Support for multiple services

   ### Technical Details
   - Location: `src/sme/`, `src/tools/sme/`
   - Knowledge base: `knowledge/datadog/`
   - Tests: 100+ new tests, all passing
   - Dependencies: js-yaml for YAML parsing
   ```

**Acceptance Criteria**:
- [ ] SME system initialized in `src/index.ts`
- [ ] All 4 SME tools registered in tool registry
- [ ] Optional validation integrated with `call_rest_api`
- [ ] `docs/api/SME_SYSTEM.md` complete (400-500 lines)
- [ ] `docs/examples/sme-examples.md` complete (10+ examples)
- [ ] CHANGELOG.md updated with all SME features
- [ ] All existing tests still passing (686 tests)
- [ ] All new tests passing (100+ tests)

**Commands**:
```bash
# Run all tests
npm test

# Build and verify
npm run build
npm run verify-tools

# Create documentation
mkdir -p docs/api docs/examples
touch docs/api/SME_SYSTEM.md docs/examples/sme-examples.md

# Commit
git add src/index.ts src/tools/registry.ts src/tools/generic/call-rest-api.ts
git add docs/api/SME_SYSTEM.md docs/examples/sme-examples.md CHANGELOG.md
git commit -m "feat: integrate SME system and complete documentation [Checkpoint 1B.5]"
```

---

## Completion Criteria

**Tests**:
- [ ] 100+ new SME tests passing
  - [ ] Loader: 15+ tests
  - [ ] Validator: 25+ tests
  - [ ] Suggester: 20+ tests
  - [ ] Tools: 80+ tests (20+ per tool)
- [ ] All existing 686 tests still passing
- [ ] Test coverage > 80% for SME system
- [ ] `npm test` passes completely

**Code Quality**:
- [ ] TypeScript compiles: `npm run build` ✓
- [ ] No TypeScript errors
- [ ] Linting passes: `npm run lint` ✓
- [ ] No `any` types (use proper interfaces)
- [ ] Code follows existing patterns

**Functionality**:
- [ ] Can load DataDog knowledge base from YAML/JSON
- [ ] Can validate metrics queries
- [ ] Can validate APM queries
- [ ] Can suggest queries from natural language
- [ ] Can explain existing queries
- [ ] All 4 MCP tools working end-to-end

**Documentation**:
- [ ] `docs/api/SME_SYSTEM.md` created (400-500 lines)
- [ ] `docs/examples/sme-examples.md` created (10+ examples)
- [ ] CHANGELOG.md updated
- [ ] Knowledge base structure documented
- [ ] Adding new services guide included

**Integration**:
- [ ] SME system initialized in main
- [ ] Tools registered in tool registry
- [ ] Optional validation in `call_rest_api`
- [ ] Works with existing MCP infrastructure

**Git**:
- [ ] Feature branch created: `feature/sme-system`
- [ ] Frequent commits with checkpoint references
- [ ] All changes committed
- [ ] Ready to merge to `main` with `--no-ff`
- [ ] Tag ready: `checkpoint-1b`

## Validation Commands

```bash
# Run all checks
npm test                    # All tests pass
npm run build               # TypeScript compiles
npm run lint                # Linting passes
npm run verify-tools        # Tool definitions valid

# Verify SME system works
node -e "
const { KnowledgeBaseLoader } = require('./dist/sme/loader.js');
const loader = new KnowledgeBaseLoader('./knowledge');
loader.loadService('datadog').then(kb => {
  console.log('✓ DataDog knowledge base loaded');
  console.log('  Endpoints:', kb.endpoints.length);
  console.log('  Filter patterns:', Object.keys(kb.filterPatterns).length);
});
"

# Check test coverage
npm run test:coverage -- --testPathPattern=sme
```

## Example Usage (After Completion)

```typescript
// Example 1: Validate query before execution
const validation = await mcp.callTool('validate_query', {
  service: 'datadog',
  query: 'service:api http.status_code:>=500',  // Missing @
  queryType: 'apm'
});
console.log(validation.correctedQuery);
// → 'service:api @http.status_code:>=500'

// Example 2: Get suggestions from intent
const suggestions = await mcp.callTool('suggest_query', {
  service: 'datadog',
  intent: 'find slow database queries in production',
  category: 'performance'
});
console.log(suggestions[0].query);
// → '@peer.db.system:postgres @duration:>1000000000 env:production'

// Example 3: Use suggestion with call_rest_api
const result = await mcp.callTool('call_rest_api', {
  service: 'datadog',
  method: 'POST',
  path: suggestions[0].endpoint,
  body: suggestions[0].example_request
});

// Example 4: Explain a query
const explanation = await mcp.callTool('explain_query', {
  service: 'datadog',
  query: 'service:api @http.status_code:>=500'
});
console.log(explanation.explanation);
// → 'Filter for service "api" AND HTTP status code >= 500 (server errors)'
```

## Design Reference

**Architecture Diagram**:
```
┌─────────────────────────────────────────────────┐
│              SME System                         │
├─────────────────────────────────────────────────┤
│  ┌──────────────┐  ┌──────────────┐            │
│  │  Knowledge   │  │    Query     │            │
│  │    Base      │→ │  Validator   │            │
│  │   Loader     │  │              │            │
│  └──────────────┘  └──────────────┘            │
│         ↓                  ↓                    │
│  ┌──────────────┐  ┌──────────────┐            │
│  │    Intent    │  │    Query     │            │
│  │   Matcher    │→ │  Suggester   │            │
│  └──────────────┘  └──────────────┘            │
│         ↓                  ↓                    │
│  ┌─────────────────────────────────┐           │
│  │       MCP Tools                 │           │
│  │  • validate_query               │           │
│  │  • suggest_query                │           │
│  │  • explain_query                │           │
│  │  • get_service_capabilities     │           │
│  └─────────────────────────────────┘           │
└─────────────────────────────────────────────────┘
                    ↓
         call_rest_api (optional validation)
```

**Query Validation Flow**:
```
User Query → QueryParser → QueryValidator → ValidationResult
                                              ↓
                                         [valid: true]
                                              OR
                                    [valid: false, corrections]
```

**Query Suggestion Flow**:
```
User Intent → IntentMatcher → FilterPatterns → QuerySuggester → Suggestions
                                    ↓
                               UseCases
```

## Next Checkpoint

After completing this checkpoint:
- **Merge to main**: `git checkout main && git merge --no-ff feature/sme-system`
- **Tag**: `git tag checkpoint-1b`
- **Update Progress**: `.claude-code/PROGRESS.md` (mark 1B complete)
- **Next**: Workstream 1C (API Response Helpers) or skip to Phase 2 (Desktop App)

---

**Created**: 2025-10-24
**Estimated Duration**: 1-2 weeks (8-12 days)
**Priority**: High (unlocks existing 2,442-line knowledge base)
**Type**: Implementation checkpoint with TDD approach
**Dependencies**: js-yaml (for YAML parsing)
