# Checkpoint 1A: Response Size Management

## Status: Completed ✅

## Context

**What**: Implement intelligent response size prediction and optimization to prevent application crashes from large API responses.

**Why**: During DataDog investigation, we experienced crashes with 287k token responses exceeding the 25k safe limit. This system predicts sizes before making API calls and auto-optimizes parameters.

**Reference**: `docs/ENHANCEMENT_RESPONSE_SIZE_MANAGEMENT.md`

## Prerequisites

- [x] Design document reviewed
- [x] Feature branch created: `feature/response-size-manager`
- [x] Dependencies installed: `npm install`
- [x] Existing tests passing: `npm test`

## Tasks (Test-Driven Development)

### Task 1: Create Test Suite ⏳
**Goal**: Write comprehensive tests before implementation

**Files to Create**:
- `src/safety/response-size-manager.test.ts`

**Test Cases to Include**:
```typescript
describe('ResponseSizeManager', () => {
  describe('estimateResponseSize', () => {
    test('estimates size from limit parameter');
    test('estimates size from time range');
    test('estimates size from historical data');
    test('combines multiple estimation strategies');
    test('provides confidence score');
    test('recommends optimization when size too large');
  });

  describe('trackActualSize', () => {
    test('records actual response size');
    test('updates historical data');
    test('maintains max 10 historical entries per endpoint');
  });

  describe('optimization suggestions', () => {
    test('suggests reducing limit parameter');
    test('suggests narrowing time range');
    test('suggests using aggregation endpoint');
    test('suggests aborting if size too large');
  });
});
```

**Acceptance**: Tests compile but fail (no implementation yet)

**Commands**:
```bash
# Create test file
touch src/safety/response-size-manager.test.ts

# Run tests (should fail)
npm test -- response-size-manager.test.ts

# Commit tests
git add src/safety/response-size-manager.test.ts
git commit -m "test: add response size manager test suite [Checkpoint 1A.1]"
```

---

### Task 2: Implement Core ResponseSizeManager Class ⏳
**Goal**: Implement class to pass tests

**Files to Create**:
- `src/safety/response-size-manager.ts`

**Interface** (from design doc):
```typescript
export interface SizeEstimate {
  estimatedTokens: number;
  confidence: number;
  recommendation: 'proceed' | 'reduce' | 'aggregate' | 'abort';
  suggestedChanges?: Array<{
    parameter: string;
    currentValue: any;
    suggestedValue: any;
    reason: string;
  }>;
}

export class ResponseSizeManager extends EventEmitter {
  private readonly TOKEN_LIMIT = 25000;
  private readonly CHARS_PER_TOKEN = 4;
  private history: Map<string, number[]>;

  estimateResponseSize(request: ApiRequest): SizeEstimate;
  trackActualSize(request: ApiRequest, actualTokens: number): void;
  getStatistics(): Map<string, Stats>;

  // Private methods
  private getHistoricalEstimate(request: ApiRequest): number;
  private getParametricEstimate(request: ApiRequest): number;
  private getHeuristicEstimate(request: ApiRequest): number;
  private calculateConfidence(estimates: Record<string, number>): number;
  private generateOptimizations(request: ApiRequest): Array<any>;
}
```

**Implementation Notes**:
- Use weighted average: historical (50%), parametric (30%), heuristic (20%)
- Detect common limit parameters: `limit`, `pageSize`, `per_page`, `count`, `maxResults`
- Extract time ranges from `from`/`to` parameters
- Emit events: `size-tracked`, `optimization-applied`

**Acceptance**: All tests pass

**Commands**:
```bash
# Implement iteratively
npm test -- --watch response-size-manager.test.ts

# Once all tests pass
git add src/safety/response-size-manager.ts
git commit -m "feat: implement response size manager [Checkpoint 1A.2]"
```

---

### Task 3: Integration with MCP Tools ⏳
**Goal**: Connect ResponseSizeManager to existing MCP tools

**Files to Modify**:
- `src/tools/call-rest-api.ts`
- `src/tools/call-graphql.ts`
- `src/index.ts` (initialize manager)

**Changes**:
1. Initialize ResponseSizeManager in main MCP server
2. Before API calls in `call-rest-api`, estimate size:
   ```typescript
   const estimate = responseSizeManager.estimateResponseSize({
     service: args.service,
     method: args.method,
     path: args.path,
     queryParams: args.queryParams,
     body: args.body
   });

   if (estimate.recommendation === 'abort') {
     return {
       error: `API call would exceed safe limit`,
       estimatedTokens: estimate.estimatedTokens,
       suggestions: estimate.suggestedChanges
     };
   } else if (estimate.recommendation === 'reduce') {
     // Auto-apply optimizations
     args = applyOptimizations(args, estimate.suggestedChanges);
   }
   ```
3. After successful API call, track actual size:
   ```typescript
   const actualTokens = Math.ceil(JSON.stringify(response).length / 4);
   responseSizeManager.trackActualSize(request, actualTokens);
   ```

**Acceptance**:
- Size estimation happens before API calls
- Optimizations applied automatically
- Actual sizes tracked for learning

**Commands**:
```bash
# Run integration tests
npm test

# Commit integration
git add src/tools/ src/index.ts
git commit -m "feat: integrate response size manager with MCP tools [Checkpoint 1A.3]"
```

---

### Task 4: Add Statistics Tool ⏳
**Goal**: Expose statistics via MCP tool

**Files to Create**:
- `src/tools/get-response-statistics.ts`

**Tool Definition**:
```typescript
export const getResponseStatistics: Tool = {
  name: 'get_response_statistics',
  description: 'Get response size statistics for API endpoints',
  inputSchema: {
    type: 'object',
    properties: {
      service: {
        type: 'string',
        description: 'Filter by service (optional)'
      }
    }
  },
  handler: async (args) => {
    const stats = responseSizeManager.getStatistics();

    // Filter by service if specified
    const filtered = args.service
      ? Array.from(stats.entries()).filter(([key]) => key.startsWith(args.service))
      : Array.from(stats.entries());

    return {
      statistics: filtered.map(([key, value]) => ({
        endpoint: key,
        averageTokens: value.avg,
        maxTokens: value.max,
        callCount: value.count
      }))
    };
  }
};
```

**Register Tool**: Add to tool list in `src/index.ts`

**Acceptance**: Tool can be called from MCP clients

**Commands**:
```bash
# Test tool
npm test

# Commit
git add src/tools/get-response-statistics.ts src/index.ts
git commit -m "feat: add response statistics MCP tool [Checkpoint 1A.4]"
```

---

### Task 5: Documentation ⏳
**Goal**: Document the Response Size Manager

**Files to Create/Modify**:
- `docs/api/RESPONSE_SIZE_MANAGER.md` (API reference)
- `CHANGELOG.md` (add entry)

**Documentation Includes**:
- Architecture overview
- Usage examples
- Configuration options
- Statistics interpretation
- Troubleshooting guide

**Acceptance**: Documentation complete and accurate

**Commands**:
```bash
git add docs/api/ CHANGELOG.md
git commit -m "docs: add response size manager documentation [Checkpoint 1A.5]"
```

---

## Completion Criteria

- [x] All tests passing: `npm test` (686 tests passed)
- [x] TypeScript compiles: `npm run build` ✓
- [x] No lint errors: `npm run lint` (no issues)
- [x] Code coverage > 80%: 100% for ResponseSizeManager
- [x] Documentation complete (docs/api/RESPONSE_SIZE_MANAGER.md)
- [x] CHANGELOG.md updated
- [x] Checkpoint status updated to "Completed"

## Validation Commands

```bash
# Run all checks
npm test
npm run type-check
npm run lint
npm run test:coverage

# Manual testing
npm run build
node dist/index.js  # Start MCP server

# Test with Claude Desktop
# Add to claude_desktop_config.json and test calls
```

## Design Reference

From `docs/ENHANCEMENT_RESPONSE_SIZE_MANAGEMENT.md`, key algorithms:

**Parametric Estimation**:
```
estimate = 100 (base)
  + (limit × 200 tokens/item)
  + (timeRangeHours × 1000 tokens/hour)
  + (fieldCount / 5 × multiplier)
```

**Heuristic by Endpoint**:
- `/search` or `/events`: 15,000 tokens
- `/aggregate` or `/analytics`: 2,000 tokens
- `/list`: 8,000 tokens
- Single resource (`/resource/{id}`): 500 tokens

**Optimization Priority**:
1. Switch to aggregation endpoint (if available)
2. Reduce limit parameter (to 10-20)
3. Narrow time range (to 1 hour)
4. Limit fields (essential only)

## Example Usage (After Implementation)

```typescript
// In MCP tool
const estimate = responseSizeManager.estimateResponseSize({
  service: 'datadog',
  method: 'POST',
  path: '/api/v2/spans/events/search',
  body: {
    filter: { query: 'service:api env:production' },
    options: { timeOffset: 14400000 },
    page: { limit: 100 }
  }
});

console.log(estimate);
// {
//   estimatedTokens: 280000,
//   confidence: 0.85,
//   recommendation: 'abort',
//   suggestedChanges: [{
//     parameter: 'approach',
//     currentValue: 'search endpoint',
//     suggestedValue: 'use /spans/analytics/aggregate instead',
//     reason: 'Response would exceed 25k token safe limit'
//   }]
// }
```

## Next Checkpoint

After completing this checkpoint:
- **Merge to master**: `git checkout master && git merge --no-ff feature/response-size-manager`
- **Tag**: `git tag checkpoint-1a`
- **Next**: Choose another workstream (1B, 1C, or 1D) or continue to Phase 2

---

**Created**: 2025-01-23
**Estimated Duration**: 6-8 hours
**Priority**: High (critical for preventing crashes)
