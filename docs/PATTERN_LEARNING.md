# Pattern Learning & Matching Engine

This document explains the Pattern Learning and Matching system that gives the MCP server "memory" capabilities, allowing AI agents to learn from successful API interactions and reuse proven patterns.

## Table of Contents

- [Overview](#overview)
- [The Core Problem](#the-core-problem)
- [The Solution: Learning Loop](#the-solution-learning-loop)
- [Architecture Components](#architecture-components)
- [Pattern Storage](#pattern-storage)
- [Pattern Matching Intelligence](#pattern-matching-intelligence)
- [Real-World Usage Examples](#real-world-usage-examples)
- [Configuration](#configuration)
- [Privacy & Security](#privacy--security)
- [Future Enhancements](#future-enhancements)

---

## Overview

The Pattern Learning Engine is an intelligent system that allows AI agents (like Claude) to:

1. **Learn** from successful API interactions
2. **Remember** proven patterns across sessions
3. **Suggest** relevant patterns for similar tasks
4. **Improve** over time based on success rates
5. **Avoid** repeating discovery work

Think of it as giving the AI agent **experience** with APIs - it learns what works and gets better over time.

---

## The Core Problem

When an AI agent works with APIs without pattern learning, it faces these challenges:

### Problem 1: No Memory Between Sessions
```
Session 1:
User: "Get Bitcoin price"
Agent: [Discovers API, figures out endpoint, succeeds]
✅ Result: Bitcoin is $67,234

Session 2 (next day):
User: "Get Bitcoin price again"
Agent: [Rediscovers API, figures out endpoint again...]
❌ Problem: Wasted time repeating the same discovery
```

### Problem 2: API Discovery is Expensive
```
Typical Discovery Process:
1. User: "Get Bitcoin price from CoinGecko"
2. Agent: Use explore_rest_patterns → finds 10 endpoints
3. Agent: Try /coins → wrong format
4. Agent: Try /simple/price → wrong parameters
5. Agent: Try /simple/price?ids=bitcoin → wrong currency
6. Agent: Try /simple/price?ids=bitcoin&vs_currencies=usd → SUCCESS!

Cost: 4-5 tool calls, 30+ seconds
```

### Problem 3: No Learning from Success
```
Agent successfully calls:
- Bitcoin price API ✅
- Ethereum price API ✅
- Cardano price API ✅

But next time: Starts from scratch, no knowledge transfer
```

### Problem 4: No Quality Tracking
```
Pattern A: Works 95% of the time (reliable)
Pattern B: Works 60% of the time (flaky)

Without learning: Agent randomly picks patterns
With learning: Agent prefers Pattern A (higher quality)
```

---

## The Solution: Learning Loop

The Pattern Learning Engine implements a complete learning cycle:

```
┌─────────────────────────────────────────────────────────────────┐
│                       LEARNING LOOP                              │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│   1. DISCOVER          2. EXECUTE          3. LEARN             │
│   Find endpoint   →    Test it        →    Save if success      │
│   (explore tools)      (call tools)        (save_api_pattern)   │
│                                                                  │
│         ↑                                         ↓              │
│         │                                         │              │
│         └──────────  4. RECALL  ─────────────────┘              │
│                   (search_learned_patterns)                      │
│                   Reuse proven patterns                          │
│                                                                  │
│   5. MONITOR                                                     │
│   Track success rates, improve over time                         │
│   (get_service_stats)                                           │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Learning Loop in Action

**First Time (Learning Phase):**
```
User: "Get Bitcoin price from CoinGecko"

Step 1: DISCOVER
Agent: [Uses explore_rest_patterns]
Found: GET /simple/price endpoint

Step 2: EXECUTE
Agent: [Uses call_rest_api]
Request: GET /simple/price?ids=bitcoin&vs_currencies=usd
Result: ✅ Success! {"bitcoin": {"usd": 67234}}

Step 3: LEARN
Agent: "This worked! Let me save it for later"
[Uses save_api_pattern]
Saved: Pattern ID "coingecko-get-bitcoin-price-in-usd-1760797889854"

Response: "Bitcoin is $67,234.50"
Time: 30 seconds (discovery + execution)
```

**Second Time (Recall Phase):**
```
User: "What's the Bitcoin price now?"

Step 4: RECALL
Agent: [Uses search_learned_patterns with query "bitcoin price"]
Found: Pattern from last time! Score: 0.98 (excellent match)

Step 2: EXECUTE
Agent: [Uses call_rest_api with saved parameters]
Result: ✅ Success! {"bitcoin": {"usd": 68123}}

Response: "Bitcoin is $68,123.75"
Time: 5 seconds (instant recall + execution)
Saved: 25 seconds vs first time! 🚀
```

**Third Time (Transfer Learning):**
```
User: "Get Ethereum price"

Step 4: RECALL
Agent: [Searches for "ethereum price"]
Found: Bitcoin pattern (score: 0.92 - similar!)
Agent: "I can adapt this pattern..."

Step 2: EXECUTE
Agent: [Modifies: bitcoin → ethereum in query params]
Request: GET /simple/price?ids=ethereum&vs_currencies=usd
Result: ✅ Success! {"ethereum": {"usd": 3456}}

Step 3: LEARN
Agent: [Saves Ethereum pattern too]

Response: "Ethereum is $3,456.78"
Time: 8 seconds (pattern adaptation + execution)
```

---

## Architecture Components

### 1. Pattern Storage Layer

```
┌─────────────────────────────────────────────────────────────┐
│                    PATTERN STORAGE                           │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  Interface: PatternStore                                     │
│  ├── savePattern(pattern): Promise<void>                    │
│  ├── getPattern(id): Promise<APIPattern | null>             │
│  ├── searchPatterns(query): Promise<APIPattern[]>           │
│  ├── updateMetadata(id, metadata): Promise<void>            │
│  └── deletePattern(id): Promise<void>                       │
│                                                              │
│  Implementations:                                            │
│  ├── JSONPatternStore                                        │
│  │   • File: ./data/patterns.json                           │
│  │   • Simple, human-readable                               │
│  │   • Good for small datasets                              │
│  │                                                           │
│  └── SQLitePatternStore ← CURRENTLY USED                    │
│      • File: ./data/patterns.db                             │
│      • Fast queries with indexes                            │
│      • Relational structure                                 │
│      • ACID compliance                                      │
│      • Better for production                                │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

**Storage Location:**
- **Local only**: Stored on user's machine
- **Path**: `./data/patterns.db`
- **Privacy**: No cloud, no sharing, user controls data
- **Size**: ~4-5 KB per pattern, supports 10,000+ patterns

### 2. Pattern Matcher

```typescript
/**
 * Pattern Matcher - Intelligent fuzzy matching with scoring
 * File: src/engine/pattern-matcher.ts
 */
class PatternMatcher {
  /**
   * Find patterns similar to the given criteria
   * Uses weighted scoring across multiple dimensions
   */
  async suggestPatterns(
    criteria: SearchCriteria,
    allPatterns: APIPattern[]
  ): Promise<ScoredPattern[]> {
    // Score each pattern
    const scored = allPatterns.map(pattern => ({
      pattern,
      score: this.calculateScore(pattern, criteria),
      matchReasons: this.getMatchReasons(pattern, criteria)
    }));

    // Sort by score (highest first)
    return scored
      .filter(s => s.score > 0.3) // Threshold
      .sort((a, b) => b.score - a.score);
  }
}
```

**Scoring Algorithm:**

```
Total Score = Weighted sum of:

1. Service Match (30%)
   • Same service (coingecko) = 1.0
   • Different service = 0.0

2. API Type Match (20%)
   • Same type (REST/GraphQL) = 1.0
   • Different type = 0.0

3. Tag Overlap (25%)
   • Jaccard similarity: intersection / union
   • ["crypto", "price"] vs ["crypto", "bitcoin", "price"]
   • = 2 shared / 3 total = 0.67

4. Text Similarity (15%)
   • Name + description similarity
   • Uses token matching
   • "Bitcoin price" vs "Ethereum price" = 0.5

5. Success Rate (10%)
   • Quality bonus for reliable patterns
   • successCount / (successCount + failureCount)
   • 45/50 uses = 0.90 → bonus

Final Score: 0.0 to 1.0
• >0.9 = Excellent match
• 0.7-0.9 = Good match
• 0.5-0.7 = Fair match
• <0.5 = Poor match (usually filtered out)
```

**Example Scoring:**

```
Query: "Get Ethereum price in USD"
Tags: ["crypto", "ethereum", "price"]

Pattern A: "Get Bitcoin Price in USD"
├── Service: coingecko     → 1.0 × 30% = 0.30
├── API Type: REST         → 1.0 × 20% = 0.20
├── Tags: 2/3 overlap      → 0.67 × 25% = 0.17
├── Text: "Bitcoin" vs "Ethereum" → 0.7 × 15% = 0.11
└── Success: 45/50         → 0.90 × 10% = 0.09
                           ─────────────────────
Total Score: 0.87 (Good match!)
Match Reasons: ["same service", "same API type", "tag overlap: crypto, price"]

Pattern B: "Get Country Details"
├── Service: countries     → 0.0 × 30% = 0.00
├── API Type: GraphQL      → 0.0 × 20% = 0.00
├── Tags: 0/4 overlap      → 0.0 × 25% = 0.00
├── Text: very different   → 0.1 × 15% = 0.02
└── Success: 10/10         → 1.0 × 10% = 0.10
                           ─────────────────────
Total Score: 0.12 (Poor match - filtered out)
```

### 3. Pattern Learning Engine

```typescript
/**
 * Pattern Learning Engine - Core learning logic
 * File: src/engine/pattern-learning.ts
 */
class PatternLearningEngine {
  constructor(
    private store: PatternStore,
    private config: LearningConfig
  ) {}

  /**
   * Save a new pattern
   */
  async savePattern(pattern: APIPattern): Promise<string> {
    // Validate pattern
    // Generate unique ID
    // Initialize metadata
    // Save to store
    return patternId;
  }

  /**
   * Search for patterns with intelligent matching
   */
  async suggestPatterns(criteria: SearchCriteria): Promise<ScoredPattern[]> {
    // Get all patterns from store
    // Use PatternMatcher to score
    // Return sorted by relevance
  }

  /**
   * Record usage of a pattern (updates success rate)
   */
  async recordUsage(
    patternId: string,
    success: boolean,
    responseTime: number
  ): Promise<void> {
    // Update success/failure count
    // Update average response time
    // Update last used timestamp
  }

  /**
   * Get statistics about learned patterns
   */
  async getStatistics(): Promise<LearningStatistics> {
    // Total patterns, success rates
    // By service, by API type
    // Top patterns by quality
  }
}
```

**Configuration:**

```typescript
interface LearningConfig {
  enabled: boolean;           // Enable/disable learning
  autoSave: boolean;          // Auto-save vs manual-save
  minSuccessCount: number;    // Minimum successes to consider pattern valid
  maxPatterns: number;        // Maximum patterns to store (prevent bloat)
}

// Current configuration (src/index.ts)
const config: LearningConfig = {
  enabled: true,
  autoSave: false,      // Manual save only (agent decides)
  minSuccessCount: 1,   // Save after 1 success
  maxPatterns: 10000,   // Support up to 10k patterns
};
```

### 4. MCP Learning Tools

Three MCP tools expose the learning engine to AI agents:

**Tool 1: save_api_pattern**
```typescript
/**
 * Manually save an API pattern for future reuse
 * File: src/tools/learning/save-pattern.ts
 */
{
  name: "save_api_pattern",
  description: "Saves a successful API interaction pattern",
  input: {
    name: "Get Bitcoin Price in USD",
    description: "Fetch current Bitcoin price",
    service: "coingecko",
    apiType: "rest",
    pattern: {
      method: "GET",
      path: "/simple/price",
      queryParams: { ids: "bitcoin", vs_currencies: "usd" },
      expectedStatus: 200
    },
    tags: ["crypto", "bitcoin", "price"]
  },
  output: {
    success: true,
    patternId: "coingecko-get-bitcoin-price-in-usd-1760797889854",
    message: "Pattern saved successfully"
  }
}
```

**Tool 2: search_learned_patterns**
```typescript
/**
 * Search for previously learned patterns
 * File: src/tools/learning/search-patterns.ts
 */
{
  name: "search_learned_patterns",
  description: "Search for patterns with intelligent matching",
  input: {
    query: "bitcoin price",      // Text search
    service: "coingecko",         // Filter by service
    apiType: "rest",              // Filter by type
    tags: ["crypto", "price"],    // Filter by tags
    limit: 10                     // Max results
  },
  output: {
    success: true,
    total: 3,
    patterns: [
      {
        id: "coingecko-get-bitcoin-price-in-usd-1760797889854",
        name: "Get Bitcoin Price in USD",
        service: "coingecko",
        apiType: "rest",
        pattern: { /* full pattern */ },
        tags: ["crypto", "bitcoin", "price"],
        quality: 0.98,          // Quality score
        successCount: 45,
        usageCount: 50
      }
    ],
    suggestions: {
      scored: [
        {
          pattern: { /* pattern details */ },
          score: 0.92,
          matchReasons: ["same service", "tag overlap"]
        }
      ],
      topMatch: { /* best match */ }
    }
  }
}
```

**Tool 3: get_service_stats**
```typescript
/**
 * Get statistics about learned patterns
 * File: src/tools/learning/service-stats.ts
 */
{
  name: "get_service_stats",
  description: "Get pattern statistics and quality metrics",
  input: {
    service: "coingecko",        // Optional: specific service
    includeTopPatterns: true     // Include top patterns
  },
  output: {
    success: true,
    statistics: {
      totalPatterns: 47,
      successRate: 0.89,         // 89% success rate
      totalUsage: 234,
      byApiType: { rest: 35, graphql: 12 },
      byService: { coingecko: 25, countries: 10, ... }
    },
    topPatterns: [
      {
        name: "Get Bitcoin Price in USD",
        quality: 0.98,
        successCount: 45,
        usageCount: 46,
        avgResponseTime: 234      // milliseconds
      }
    ]
  }
}
```

---

## Pattern Storage

### Database Schema (SQLite)

**patterns table:**
```sql
CREATE TABLE patterns (
  id                TEXT PRIMARY KEY,
  name              TEXT NOT NULL,
  description       TEXT NOT NULL,
  service           TEXT NOT NULL,
  api_type          TEXT CHECK(api_type IN ('rest', 'graphql')),
  pattern_data      TEXT NOT NULL,    -- JSON
  tags              TEXT NOT NULL,    -- JSON array
  created_at        TEXT NOT NULL,
  last_used         TEXT NOT NULL,
  success_count     INTEGER DEFAULT 0,
  failure_count     INTEGER DEFAULT 0,
  avg_response_time REAL DEFAULT 0
);

-- Indexes for fast queries
CREATE INDEX idx_patterns_service ON patterns(service);
CREATE INDEX idx_patterns_api_type ON patterns(api_type);
CREATE INDEX idx_patterns_last_used ON patterns(last_used DESC);
```

**usage_history table:**
```sql
CREATE TABLE usage_history (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  pattern_id    TEXT NOT NULL,
  timestamp     TEXT NOT NULL,
  success       INTEGER NOT NULL,      -- 0 or 1
  response_time REAL NOT NULL,
  error         TEXT,
  FOREIGN KEY (pattern_id) REFERENCES patterns(id) ON DELETE CASCADE
);

CREATE INDEX idx_usage_pattern_id ON usage_history(pattern_id);
CREATE INDEX idx_usage_timestamp ON usage_history(timestamp DESC);
```

### Example Pattern Record

```json
{
  "id": "coingecko-get-bitcoin-price-in-usd-1760797889854",
  "name": "Get Bitcoin Price in USD",
  "description": "Fetch current Bitcoin price in US dollars",
  "service": "coingecko",
  "apiType": "rest",
  "pattern": {
    "method": "GET",
    "path": "/simple/price",
    "queryParams": {
      "ids": "bitcoin",
      "vs_currencies": "usd"
    },
    "expectedStatus": 200,
    "responseShape": {
      "bitcoin": { "usd": "number" }
    }
  },
  "tags": ["crypto", "bitcoin", "price"],
  "metadata": {
    "createdAt": "2025-10-18T14:31:29.855Z",
    "lastUsed": "2025-10-18T16:45:12.123Z",
    "successCount": 45,
    "failureCount": 5,
    "avgResponseTime": 234.5
  },
  "quality": 0.90      // Calculated: 45/(45+5) = 0.90
}
```

### Storage Statistics

```
Current Database: data/patterns.db
Size: 40 KB
Patterns: 9
├── coingecko: 6 patterns
└── countries: 3 patterns

Capacity:
├── 100 patterns   ≈ 440 KB
├── 1,000 patterns ≈ 4.4 MB
└── 10,000 patterns ≈ 44 MB (config limit)

Performance:
├── Save pattern: ~5ms
├── Search patterns: ~10ms (with indexes)
└── Get statistics: ~15ms
```

---

## Pattern Matching Intelligence

### Matching Strategies

**1. Exact Match**
```
Query: service="coingecko", path="/simple/price"
Finds: Exact matches only
Speed: Very fast
Use case: Known pattern lookup
```

**2. Service + Type Match**
```
Query: service="coingecko", apiType="rest"
Finds: All REST patterns for coingecko
Speed: Fast (indexed)
Use case: Browse service capabilities
```

**3. Tag-Based Match**
```
Query: tags=["crypto", "price"]
Finds: Any patterns with these tags
Speed: Fast
Use case: Semantic search
```

**4. Text Similarity Match**
```
Query: "ethereum price data"
Finds: Patterns with similar names/descriptions
Algorithm: Token overlap + fuzzy matching
Speed: Medium
Use case: Natural language search
```

**5. Intelligent Hybrid Match** (Most Powerful)
```
Query: {
  query: "get crypto prices",
  service: "coingecko",
  tags: ["price"]
}

Process:
1. Filter by service (coingecko) → 25 patterns
2. Filter by tags (price) → 15 patterns
3. Score by text similarity → ranked results
4. Boost by success rate → quality sort
5. Return top 10 patterns

Result: Best matches with scores and reasons
```

### Match Reasons

The system explains WHY a pattern matches:

```typescript
{
  pattern: "Get Bitcoin Price in USD",
  score: 0.87,
  matchReasons: [
    "same service: coingecko",
    "same API type: rest",
    "tag overlap: crypto, price",
    "text similarity: 0.70",
    "high success rate: 90%"
  ]
}
```

This helps the AI agent understand and explain matches to users.

---

## Real-World Usage Examples

### Example 1: API Exploration Assistant

```
User: "Help me explore the CoinGecko API"

Claude (Session 1):
1. Uses explore_rest_patterns
   Found: 15 endpoints

2. Tests key endpoints:
   • GET /simple/price ✅
   • GET /coins/markets ✅
   • GET /coins/{id} ✅

3. Saves successful patterns:
   [Uses save_api_pattern for each]
   Saved: 3 patterns

4. Returns: "I've explored CoinGecko and saved 3 working patterns"

Claude (Session 2, weeks later):
User: "What CoinGecko endpoints do I have access to?"

1. Uses search_learned_patterns(service="coingecko")
2. Returns: 3 saved patterns immediately
3. No need to rediscover!

Time saved: 2-3 minutes of discovery work
```

### Example 2: Daily Workflow Automation

```
User: "I need to check crypto prices daily. Set up a pattern."

Claude (First Day):
1. Gets Bitcoin price ✅
2. Saves pattern with tags: ["crypto", "bitcoin", "daily"]
3. Gets Ethereum price ✅
4. Saves pattern with tags: ["crypto", "ethereum", "daily"]
5. Returns: "Created 2 patterns for daily crypto price checks"

Claude (Every Other Day):
User: "Run my daily crypto check"

1. Searches: tags=["crypto", "daily"]
2. Finds: 2 patterns
3. Executes both patterns
4. Returns results in 5 seconds

Without learning: Would need to discover APIs every time
With learning: Instant execution
```

### Example 3: Error Recovery & Adaptation

```
User: "Get stock price for AAPL"

Claude (Attempt 1):
1. Searches: "stock price" → finds Pattern A (Polygon.io)
2. Calls Pattern A
3. Result: ❌ Rate limit exceeded

Claude (Attempt 2):
1. Searches again → finds Pattern B (Alpha Vantage)
2. Calls Pattern B
3. Result: ✅ Success!

Claude (Updates):
1. Records failure for Pattern A (quality drops to 60%)
2. Records success for Pattern B (quality rises to 95%)

Next Time:
1. Searches "stock price"
2. Finds both patterns, but B has higher quality
3. Tries Pattern B first (learns from experience!)
```

### Example 4: Cross-API Intelligence

```
User: "Compare Bitcoin prices across multiple APIs"

Claude:
1. Searches: tags=["crypto", "bitcoin", "price"]
2. Finds patterns for:
   • CoinGecko ✅ (quality: 0.98)
   • CoinCap ✅ (quality: 0.85)
   • Coinbase ✅ (quality: 0.75)

3. Executes all 3 patterns in parallel
4. Compares results:
   • CoinGecko: $67,234.50 (234ms)
   • CoinCap: $67,235.00 (456ms)
   • Coinbase: $67,233.25 (789ms)

5. Recommends: "CoinGecko is fastest and most reliable (98% success rate)"

Without learning: Wouldn't know which API to prefer
With learning: Data-driven recommendations
```

### Example 5: Pattern Transfer Learning

```
User: "Get prices for Bitcoin, Ethereum, Cardano, Solana, Polkadot"

Claude (Smart Approach):
1. Gets Bitcoin price
2. Saves pattern
3. For Ethereum:
   • Searches for similar pattern (finds Bitcoin)
   • Adapts: Changes "bitcoin" → "ethereum" in params
   • Tests: ✅ Works!
   • Saves adapted pattern

4. For Cardano, Solana, Polkadot:
   • Reuses pattern template
   • Changes coin name only
   • All succeed ✅

Result: 5 patterns saved with minimal discovery work
```

---

## Configuration

### Current Configuration

```typescript
// src/index.ts

// Initialize pattern storage
const patternStore = new SQLitePatternStore('./data/patterns.db');
await patternStore.initialize();

// Initialize learning engine
learningEngine = new PatternLearningEngine(patternStore, {
  enabled: true,           // Pattern learning is ON
  autoSave: false,         // Manual save only
  minSuccessCount: 1,      // Save after 1 success
  maxPatterns: 10000,      // Maximum 10k patterns
});

// Register learning tools
toolRegistry = new ToolRegistry(clientManager, learningEngine);
```

### Configuration Options

**Storage Backend:**
```typescript
// Option 1: JSON file storage (simple, human-readable)
const patternStore = new JSONPatternStore('./data/patterns.json');

// Option 2: SQLite storage (fast, production-ready) ← CURRENT
const patternStore = new SQLitePatternStore('./data/patterns.db');

// Future: PostgreSQL, MySQL, etc.
```

**Learning Mode:**
```typescript
// Mode 1: Manual save (current)
{
  enabled: true,
  autoSave: false,  // Agent explicitly calls save_api_pattern
}

// Mode 2: Smart auto-save (Task 3.9 - future)
{
  enabled: true,
  autoSave: true,
  filters: {
    minUsageCount: 2,              // Save after 2 uses
    excludeSensitiveData: true,    // Filter PII
    excludeOneTimeQueries: true,   // Skip one-offs
  }
}

// Mode 3: Aggressive auto-save (learning phase)
{
  enabled: true,
  autoSave: true,
  filters: {
    minSuccessRate: 0.5,           // Save if >50% success
    excludeSensitiveData: true,
  }
}
```

**Pattern Limits:**
```typescript
{
  minSuccessCount: 1,      // Minimum successes to keep pattern
  maxPatterns: 10000,      // Global limit
  maxPatternsPerService: 100,  // Per-service limit (future)
}
```

### Environment Variables

```bash
# .env file (future enhancement)

# Enable/disable pattern learning
PATTERN_LEARNING_ENABLED=true

# Auto-save mode
PATTERN_AUTO_SAVE=false

# Storage backend
PATTERN_STORE_TYPE=sqlite          # json | sqlite | postgres
PATTERN_STORE_PATH=./data/patterns.db

# Limits
PATTERN_MAX_TOTAL=10000
PATTERN_MAX_PER_SERVICE=100
```

---

## Privacy & Security

### Privacy Model

```
┌──────────────────────────────────────────────────────────────┐
│                   PRIVACY GUARANTEE                           │
├──────────────────────────────────────────────────────────────┤
│                                                               │
│  ✅ LOCAL STORAGE ONLY                                       │
│     • Patterns stored on user's machine                      │
│     • No cloud storage                                        │
│     • No external servers                                     │
│     • No data transmission                                    │
│                                                               │
│  ✅ USER CONTROL                                             │
│     • User owns the database file                            │
│     • Can inspect: sqlite3 data/patterns.db                  │
│     • Can backup: cp data/patterns.db backup/                │
│     • Can delete: rm data/patterns.db                        │
│     • Can share: Copy file manually                          │
│                                                               │
│  ✅ ISOLATION                                                │
│     • Each project has own database                          │
│     • No cross-project sharing                               │
│     • No multi-user sharing (without explicit copy)          │
│                                                               │
│  ✅ NO PII BY DEFAULT                                        │
│     • Patterns store API structure, not data                 │
│     • No response data saved                                 │
│     • Only pattern metadata                                  │
│                                                               │
└──────────────────────────────────────────────────────────────┘
```

### What's Stored vs Not Stored

**✅ Stored (Pattern Structure):**
```json
{
  "service": "api-service",
  "method": "GET",
  "path": "/users/{id}",
  "queryParams": { "include": "profile" },
  "expectedStatus": 200
}
```

**❌ NOT Stored (Response Data):**
```json
{
  "id": "12345",                    // ← NOT STORED
  "name": "John Doe",               // ← NOT STORED
  "email": "john@example.com",      // ← NOT STORED
  "ssn": "123-45-6789"              // ← NOT STORED
}
```

The system only remembers **how to call** the API, not the actual data returned.

### Security Considerations

**Risk: Saving Sensitive Patterns**
```
Bad Pattern:
{
  "path": "/account/{accountId}",
  "pathParams": { "accountId": "123-45-6789" }  // ← SSN!
}

Mitigation:
• Manual save mode (agent decides what to save)
• Future: Sensitive data detection (Task 3.9)
• User can review: sqlite3 data/patterns.db
```

**Risk: Pattern Database Theft**
```
If attacker gets data/patterns.db:
• They learn your API structure ⚠️
• But no actual data or credentials ✅
• Similar to stealing API documentation

Mitigation:
• Database is local (not exposed)
• Standard file permissions
• Encrypt disk (OS-level)
```

**Risk: API Keys in Patterns**
```
Bad Pattern:
{
  "queryParams": { "api_key": "secret-key-12345" }  // ← BAD!
}

Good Pattern:
{
  "queryParams": { "api_key": "${ENV_API_KEY}" }    // ← GOOD!
}

Mitigation:
• Use environment variables for secrets
• Don't save actual keys in patterns
• Future: Automatic credential detection
```

### Backup & Portability

**Manual Backup:**
```bash
# Backup database
cp data/patterns.db backups/patterns-$(date +%Y%m%d).db

# Restore from backup
cp backups/patterns-20250118.db data/patterns.db
```

**Export to JSON:**
```bash
# Export all patterns
sqlite3 data/patterns.db <<EOF
.mode json
.output patterns-export.json
SELECT * FROM patterns;
EOF
```

**Share with Team:**
```bash
# Option 1: Copy database file
cp data/patterns.db /shared/drive/team-patterns.db

# Option 2: Export to version control
sqlite3 data/patterns.db .dump > patterns.sql
git add patterns.sql
git commit -m "Share learned patterns"
```

---

## Future Enhancements

### Task 3.9: Smart Auto-Save with Filtering

**Status**: Planned (see IMPLEMENTATION_ROADMAP.md)

**Features:**
- Automatic pattern saving after N successful uses
- Sensitive data detection and filtering
- Pattern quality scoring
- Deduplication of similar patterns
- Per-service pattern limits

**Benefits:**
- No manual save_api_pattern calls needed
- Captures patterns agent might forget
- Privacy protection (filters PII)
- Quality control (filters junk patterns)

**Configuration Modes:**
```typescript
// Manual (current)
{ autoSave: false }

// Smart (recommended)
{
  autoSave: true,
  filters: {
    minUsageCount: 2,
    excludeSensitiveData: true,
    excludeOneTimeQueries: true
  }
}

// Aggressive (learning phase)
{
  autoSave: true,
  filters: {
    minSuccessRate: 0.5,
    excludeSensitiveData: true
  }
}
```

### Additional Future Enhancements

**1. Pattern Versioning**
```
Track pattern evolution:
├── v1: GET /api/v1/users
├── v2: GET /api/v2/users  (updated)
└── v3: GET /api/v3/users  (current)

Automatic migration when API changes
```

**2. Pattern Sharing**
```
Export patterns:
• To JSON for version control
• To MCP pattern marketplace (future)
• To team shared storage

Import patterns:
• From other projects
• From community patterns
• From team members
```

**3. Pattern Analytics Dashboard**
```
Visualize:
• Most used patterns
• Success rate trends
• Response time graphs
• Service coverage
• Pattern quality scores
```

**4. Cross-Service Pattern Learning**
```
Learn patterns across services:
"GET /api/users/{id}" works for:
├── service-a
├── service-b
└── service-c

Suggest pattern when exploring new service-d
```

**5. Pattern Optimization**
```
Suggest improvements:
• "This pattern is slow (890ms)"
• "Try caching for 5 minutes"
• "Alternative endpoint is 3x faster"
```

**6. Pattern Debugging**
```
Enhanced error messages:
"Pattern 'Get Bitcoin Price' failed:
• Expected: 200 OK
• Got: 429 Rate Limited
• Suggestion: Try backup pattern 'Get Bitcoin Price (CoinCap)'"
```

---

## Summary

The Pattern Learning Engine gives AI agents "memory" and "experience" with APIs:

**Key Benefits:**
- ✅ **Faster**: 5 seconds vs 30 seconds for repeated tasks
- ✅ **Smarter**: Learns from success, avoids failures
- ✅ **Persistent**: Knowledge survives across sessions
- ✅ **Intelligent**: Fuzzy matching finds relevant patterns
- ✅ **Quality-Aware**: Prefers reliable patterns
- ✅ **Private**: Local storage, user control

**How It Works:**
1. Agent discovers API (expensive)
2. Agent saves pattern (cheap)
3. Agent recalls pattern later (instant)
4. Agent adapts patterns for similar tasks (smart)
5. System tracks quality over time (learning)

**Real Impact:**
- First time: 30 seconds (discovery)
- Second time: 5 seconds (recall) → **83% faster**
- Third time: 3 seconds (optimization) → **90% faster**

The Pattern Learning Engine transforms a stateless MCP server into an intelligent, learning system that gets better with use! 🚀

---

## See Also

- [DESIGN.md](DESIGN.md) - Overall architecture
- [API.md](API.md) - MCP tool reference
- [BEST_PRACTICES.md](BEST_PRACTICES.md) - Usage guidelines
- [IMPLEMENTATION_ROADMAP.md](../IMPLEMENTATION_ROADMAP.md) - Task 3.9 details
- [checkpoints/3.1-pattern-storage.md](../checkpoints/3.1-pattern-storage.md)
- [checkpoints/3.2-pattern-learning.md](../checkpoints/3.2-pattern-learning.md)
- [checkpoints/3.3-learning-tools.md](../checkpoints/3.3-learning-tools.md)
