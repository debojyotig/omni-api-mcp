# Checkpoint 2H-A: MCP Foundation Fixes - Error Handling & Pattern Validation

**Phase**: Phase 2H - Agent Efficiency & Accuracy Improvements
**Repository**: omni-api-mcp
**Branch**: `feature/checkpoint-2h-a-error-handling`
**Dependencies**: None (foundation work)
**Status**: ⏳ Not Started
**Priority**: 🔴 Critical (Fixes agent hallucinations and pattern pollution)

---

## 🎯 Goals

Fix critical bugs in MCP server that cause agent inefficiency:

1. **GraphQL Wrong API Type Error** - Agent gets vague error when trying GraphQL on REST services
2. **Pattern Pollution** - Empty/error responses saved as "successful patterns"
3. **Tool Description Clarity** - Services don't document which API types they support

## 📋 Tasks

### Task 1: Fix GraphQL Wrong API Type Error Handler ✅

**Goal**: Return clear, actionable error when agent tries GraphQL on REST services

**Problem**:
```typescript
// Agent tries: call_graphql with service: "datadog"
// Gets: Generic EXECUTION_ERROR with message "Service is not a GraphQL service: datadog (type: rest)"
// Missing: List of available GraphQL services, suggestion to use call_rest_api
```

**Files**:
- `src/tools/generic/call-graphql.ts`

**Changes**:

Add new error handler **before line 273**:

```typescript
// Handle wrong API type errors (NEW - add before "Service not found" check)
if (error instanceof Error && error.message.includes('not a GraphQL service')) {
  const availableServices = this.clientManager.getAvailableGraphQLServices();

  // Extract service name and type from error
  const serviceMatch = error.message.match(/Service is not a GraphQL service: (\w+) \(type: (\w+)\)/);
  const serviceName = serviceMatch ? serviceMatch[1] : 'unknown';
  const serviceType = serviceMatch ? serviceMatch[2] : 'unknown';

  const aiError = ErrorHandler.enhance(
    'WRONG_API_TYPE',
    `Service "${serviceName}" does not support GraphQL - it only supports ${serviceType.toUpperCase()} API`,
    {
      service: serviceName,
      serviceType,
      tool: 'call_graphql',
      userIntent: 'execute GraphQL query',
      input: input as any,
      availableGraphQLServices: availableServices,
      additionalContext: {
        recommendation: serviceType === 'rest' ?
          `Use call_rest_api tool instead to query ${serviceName}` :
          `${serviceName} does not support API queries`,
      }
    },
    error
  );

  return {
    success: false,
    errors: [
      {
        message: `Service "${serviceName}" does not support GraphQL - use ${serviceType.toUpperCase()} API instead`,
        extensions: {
          serviceType,
          availableGraphQLServices: availableServices.length > 0 ?
            `GraphQL is only available for: ${availableServices.join(', ')}` :
            'No GraphQL services are currently available',
          suggestion: serviceType === 'rest' ?
            `Use call_rest_api instead` :
            `Service does not support API queries`
        }
      },
    ],
    aiError,
    requestDetails: {
      duration,
    },
  };
}

// Existing "Service not found" check follows (line 273)...
```

**Testing**:

```typescript
// Test case: Try GraphQL with REST service
const result = await callGraphQLTool.execute({
  service: 'datadog',
  query: '{ __typename }'
});

// Expected result:
{
  success: false,
  aiError: {
    code: 'WRONG_API_TYPE',
    message: "Service 'datadog' does not support GraphQL - it only supports REST API",
    recovery: {
      suggestions: ["Use call_rest_api tool instead to query datadog"]
    },
    availableGraphQLServices: ["countries", "spacex"]
  }
}
```

**Success Criteria**:
- [ ] New error handler added before line 273
- [ ] Returns `WRONG_API_TYPE` code (not generic `EXECUTION_ERROR`)
- [ ] Message clearly states REST vs GraphQL
- [ ] Lists available GraphQL services
- [ ] Suggests `call_rest_api` as alternative
- [ ] TypeScript compilation passes: `npm run build`
- [ ] Test with Datadog returns clear error

---

### Task 2: Add Pattern Validation ✅

**Goal**: Prevent saving empty/error responses as "successful patterns"

**Problem**:
```typescript
// Currently saves anything with HTTP 200:
if (this.config.autoSave && context.success) {
  await this.savePattern(pattern);  // Saves empty arrays, error objects, null
}
```

**Files**:
- `src/engine/pattern-learning.ts`

**Changes**:

1. **Add validation method** (after line 502):

```typescript
/**
 * Check if a pattern is worth saving
 * Rejects empty results, error responses, and null data
 */
private isPatternWorthSaving(context: InteractionContext): boolean {
  // Don't save if no response data
  if (!context.pattern) {
    return false;
  }

  // For REST patterns, check response data
  if (context.apiType === 'rest') {
    const restPattern = context.pattern as RestPattern;

    // Check if response exists in pattern
    const response = (restPattern as any).response;

    // Reject null/undefined
    if (response === null || response === undefined) {
      return false;
    }

    // Reject empty arrays
    if (Array.isArray(response) && response.length === 0) {
      return false;
    }

    // Reject error objects
    if (response.error || response.errors) {
      return false;
    }

    // Reject empty objects (no keys)
    if (typeof response === 'object' && Object.keys(response).length === 0) {
      return false;
    }
  }

  // For GraphQL patterns, check data field
  if (context.apiType === 'graphql') {
    const gqlPattern = context.pattern as GraphQLPattern;
    const response = (gqlPattern as any).response;

    // Reject if no data or errors present
    if (!response || !response.data || response.errors) {
      return false;
    }
  }

  return true;
}
```

2. **Update recordInteraction** (line 147):

```typescript
// BEFORE:
if (this.config.autoSave && context.success) {
  const pattern = this.createPatternFromInteraction(context, patternId);
  await this.savePattern(pattern);
  return patternId;
}

// AFTER:
if (this.config.autoSave && context.success && this.isPatternWorthSaving(context)) {
  const pattern = this.createPatternFromInteraction(context, patternId);
  await this.savePattern(pattern);
  return patternId;
}
```

**Testing**:

```typescript
// Test 1: Reject empty array
await engine.recordInteraction({
  service: 'datadog',
  apiType: 'rest',
  pattern: { method: 'GET', path: '/api/test', response: [] },
  success: true,
  responseTime: 100
});
// Should NOT save pattern

// Test 2: Reject error object
await engine.recordInteraction({
  service: 'datadog',
  apiType: 'rest',
  pattern: { method: 'GET', path: '/api/test', response: { error: 'Not found' } },
  success: true,
  responseTime: 100
});
// Should NOT save pattern

// Test 3: Accept valid data
await engine.recordInteraction({
  service: 'datadog',
  apiType: 'rest',
  pattern: { method: 'GET', path: '/api/test', response: { data: [1, 2, 3] } },
  success: true,
  responseTime: 100
});
// SHOULD save pattern
```

**Success Criteria**:
- [ ] `isPatternWorthSaving()` method added
- [ ] `recordInteraction()` uses validation
- [ ] Empty arrays not saved
- [ ] Error objects not saved
- [ ] Null/undefined not saved
- [ ] Valid data IS saved
- [ ] TypeScript compilation passes
- [ ] Tests pass: `npm test` (if tests exist)

---

### Task 3: Document API Types in Tool Descriptions ✅

**Goal**: Make tool descriptions explicitly state which services they support

**Problem**: Agent doesn't know which services support REST vs GraphQL

**Files**:
- `src/tools/generic/call-rest-api.ts`
- `src/tools/generic/call-graphql.ts`

**Changes**:

1. **call-rest-api.ts** (around line 59, update description):

```typescript
static getDefinition() {
  return {
    name: 'call_rest_api',
    description: `Makes a REST API call to any registered service with automatic authentication.

SUPPORTED SERVICES (REST only):
- datadog - Monitoring and observability platform
- github - Repository and code management
- jsonplaceholder - Testing API
- httpbin - HTTP testing service
- coingecko, coinbase, coincap - Cryptocurrency data
- tmdb - Movie database
- (See get_service_stats for full list)

WHEN TO USE:
- User asks for specific data from a REST service (NOT GraphQL services)
- After discovering an endpoint with explore_rest_patterns
- When you know the exact API endpoint path and service name

WRONG TOOL:
- For GraphQL services (countries, spacex), use call_graphql instead

WHAT IT RETURNS:
...rest of description
```

2. **call-graphql.ts** (around line 58, update description):

```typescript
static getDefinition() {
  return {
    name: 'call_graphql',
    description: `Executes a GraphQL query or mutation against a registered service with automatic authentication.

SUPPORTED SERVICES (GraphQL only):
- countries - Country information (public API)
- spacex - Space missions and launches (public API)

WHEN TO USE:
- User asks for data from a GraphQL API (e.g., "get country information", "list SpaceX launches")
- After using introspect_graphql_schema to discover available fields
- When you need to fetch related data in a single request (GraphQL strength)
- For mutations that create/update data via GraphQL

WRONG TOOL:
- For REST services (datadog, github, etc.), use call_rest_api instead
- If you try a REST service with this tool, you'll get WRONG_API_TYPE error

WHAT IT RETURNS:
...rest of description
```

**Success Criteria**:
- [ ] `call_rest_api` description lists REST services
- [ ] `call_rest_api` warns against using for GraphQL
- [ ] `call_graphql` description lists GraphQL services
- [ ] `call_graphql` warns against using for REST
- [ ] TypeScript compilation passes
- [ ] Tool definitions updated in registry

---

## 🧪 Testing Strategy

### Unit Tests

```bash
# Test error handlers
npm test src/tools/generic/call-graphql.test.ts

# Test pattern validation
npm test src/engine/pattern-learning.test.ts

# Full test suite
npm test
```

### Integration Test

```bash
# 1. Build
npm run build

# 2. Start server (in terminal 1)
npm start

# 3. Test from omni-agent (in terminal 2)
cd ../omni-agent
npm run dev

# In app:
# - Try call_graphql with service: "datadog"
# - Should see clear error with available GraphQL services
# - Should NOT save empty pattern results
```

### Manual Verification

```bash
# 1. Check GraphQL error
# From omni-agent, try Datadog GraphQL query
# Verify error message includes:
# - "does not support GraphQL"
# - "Available GraphQL services: countries, spacex"
# - "Use call_rest_api instead"

# 2. Check pattern database
sqlite3 data/patterns.db
> SELECT COUNT(*) FROM patterns WHERE service='datadog';
# Should be 0 if all queries returned empty results
```

---

## 📊 Expected Results

### Before Checkpoint 2H-A

| Issue | Status |
|-------|--------|
| GraphQL error for Datadog | Generic `EXECUTION_ERROR` |
| Available GraphQL services | Not shown |
| Suggestion to use REST | No guidance |
| Empty patterns saved | Yes (pollutes DB) |
| Error patterns saved | Yes (pollutes DB) |
| Tool descriptions | No API type info |

### After Checkpoint 2H-A

| Issue | Status |
|-------|--------|
| GraphQL error for Datadog | Clear `WRONG_API_TYPE` |
| Available GraphQL services | Listed: countries, spacex |
| Suggestion to use REST | "Use call_rest_api instead" |
| Empty patterns saved | No (filtered out) |
| Error patterns saved | No (filtered out) |
| Tool descriptions | Document REST vs GraphQL |

---

## 🔗 Downstream Impact

**Affects**: omni-agent checkpoint-2h-b

**Breaking Changes**: None (additive only)

**Integration Steps for omni-agent**:
1. Update `package.json` to checkpoint-2h-a tag
2. Run `npm install`
3. Verify new error messages in integration tests
4. See `checkpoint-2h-b.md` for agent-side changes

**What omni-agent Gets**:
- ✅ Clear GraphQL vs REST error messages
- ✅ Clean pattern database (no empty results)
- ✅ Tool descriptions state API types

---

## 🚀 Execution Plan

### Time Estimate: 4-6 hours

```
Task 1: GraphQL error handler     (2 hours)
Task 2: Pattern validation         (2 hours)
Task 3: Tool descriptions          (1 hour)
Testing & verification             (1 hour)
```

### Step-by-Step

```bash
# 1. Create feature branch
git checkout -b feature/checkpoint-2h-a-error-handling

# 2. Task 1 - GraphQL error
# Edit src/tools/generic/call-graphql.ts
# Add new error handler before line 273
npm run build  # Verify

# 3. Task 2 - Pattern validation
# Edit src/engine/pattern-learning.ts
# Add isPatternWorthSaving() method
# Update recordInteraction() call
npm run build  # Verify

# 4. Task 3 - Tool descriptions
# Edit src/tools/generic/call-rest-api.ts
# Edit src/tools/generic/call-graphql.ts
npm run build  # Verify

# 5. Test
npm test  # If tests exist
npm start  # Start server
# Test from omni-agent

# 6. Commit
git add -A
git commit -m "fix: improve error handling and pattern validation (checkpoint-2h-a)

Changes:
- Add WRONG_API_TYPE error for GraphQL on REST services
- List available GraphQL services in error message
- Suggest call_rest_api as alternative
- Validate patterns before saving (reject empty/error results)
- Document API types in tool descriptions

Fixes:
- Agent no longer gets vague error when trying GraphQL on Datadog
- Pattern database no longer polluted with empty results
- Tool descriptions clearly state REST vs GraphQL

Testing:
- GraphQL error returns WRONG_API_TYPE with guidance
- Empty patterns not saved to database
- Tool descriptions updated
- TypeScript compilation clean

Downstream:
- Required by omni-agent checkpoint-2h-b
- No breaking changes

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude <noreply@anthropic.com>"

# 7. Tag
git tag checkpoint-2h-a

# 8. Push
git push origin feature/checkpoint-2h-a-error-handling --tags
```

---

## ✅ Success Criteria Summary

- [ ] GraphQL error handler returns `WRONG_API_TYPE`
- [ ] Error lists available GraphQL services
- [ ] Error suggests `call_rest_api` alternative
- [ ] `isPatternWorthSaving()` method implemented
- [ ] Empty results not saved to patterns DB
- [ ] Error results not saved to patterns DB
- [ ] Valid data IS saved to patterns DB
- [ ] `call_rest_api` description lists REST services
- [ ] `call_graphql` description lists GraphQL services
- [ ] TypeScript compilation passes: `npm run build`
- [ ] Integration test from omni-agent works
- [ ] Commit tagged and pushed

---

## 📚 References

- **Analysis**: Cross-repo efficiency analysis from omni-agent session
- **Error Handler Location**: `src/tools/generic/call-graphql.ts:273`
- **Pattern Learning**: `src/engine/pattern-learning.ts:146-151`
- **Downstream Checkpoint**: omni-agent `.claude-code/checkpoints/checkpoint-2h-b.md`

---

## 🎯 Next Steps After Completion

1. **Merge to main** after testing passes
2. **Tag as checkpoint-2h-a**
3. **Notify omni-agent team** - ready for checkpoint-2h-b
4. **Update PROGRESS.md** with completion status

---

## 📝 Notes for Claude Code Session

When you open this checkpoint in a fresh session:

1. **Read this file completely** before starting
2. **Follow tasks in order** (1 → 2 → 3)
3. **Test after each task** to catch issues early
4. **Commit with checkpoint reference** in message
5. **Coordinate with omni-agent** - they're blocked waiting for this

**Context**: This fixes the root cause of agent hallucinations where GraphQL attempts on REST services returned vague errors, and pattern database got polluted with empty results.
