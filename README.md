# Omni-API MCP Server

**Intelligent API Gateway for MCP Ecosystem** - A unified gateway to 30+ enterprise APIs with built-in intelligence, pattern learning, and response size management.

[![MCP](https://img.shields.io/badge/MCP-Compatible-blue)](https://modelcontextprotocol.io/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-20%2B-green)](https://nodejs.org/)

---

## What is Omni-API MCP?

**Omni-API MCP** is an intelligent MCP (Model Context Protocol) server that provides a unified gateway to 30+ enterprise APIs (DataDog, GitHub, ServiceNow, etc.) with built-in intelligence.

Think of it as **API Gateway for AI Agents** - instead of connecting directly to 30+ official MCP servers, AI agents connect to one intelligent orchestration layer that:

- 🔍 **Discovers Services** - Dynamic service catalog with capabilities, metadata, and query patterns
- 🛡️ **Prevents Crashes** - Response Size Management predicts and optimizes API calls before execution
- 🧠 **Learns Patterns** - Stores successful API interactions across sessions for faster iteration
- 🔗 **Correlates Data** - Combines data from multiple services intelligently
- 📊 **Enterprise Features** - Audit logging, cost tracking, rate limiting built-in
- 🎯 **Service SME** - Structured knowledge base system for API expertise

### Why Use This Instead of Official MCP Servers?

**Omni-API MCP complements official MCP servers, not replaces them.**

```
┌─────────────────────────────────────────────────────────────┐
│                      AI Agent / LLM                         │
└──────────────┬──────────────────────────────────────────────┘
               │
               ├── omni-api-mcp (Orchestration Layer) ⭐
               │   ├── 1 config vs 30+ configs
               │   ├── Response size prediction (prevents crashes)
               │   ├── Cross-service data correlation
               │   ├── Pattern learning across sessions
               │   ├── Enterprise audit logging
               │   └── Cost tracking & rate limiting
               │
               ├── @modelcontextprotocol/server-github
               ├── @modelcontextprotocol/server-datadog
               └── ... 30+ other official MCP servers
```

**Use omni-api-mcp when you need:**
- Multiple service coordination (correlating DataDog + GitHub data)
- Response size safety (DataDog queries can return 200k+ tokens)
- Pattern learning across sessions
- Enterprise audit trails
- Cost tracking and optimization

See [docs/architecture/STRATEGIC_VALUE_ANALYSIS.md](docs/architecture/STRATEGIC_VALUE_ANALYSIS.md) for detailed comparison.

---

## Key Features

### 🔍 Dataset Discovery & Service Catalog
Intelligent service discovery with rich metadata:
- Dynamic discovery of all configured services (30+ APIs)
- Filter by category (monitoring, code, finance, etc.) and tags
- Automatic capability detection (query, mutate, aggregate, stream, search)
- Rich metadata: data models, relationships, query patterns
- Fast in-memory catalog with indexed lookups

### 🛡️ Response Size Management (Crash Prevention)
Predicts API response sizes **before** calling and auto-optimizes to prevent crashes:
- Estimates size from query parameters (limits, time ranges)
- Auto-reduces limits or narrows time ranges if response would be too large
- Aborts requests that would exceed 25k tokens
- Tracks actual sizes for better future predictions

### 🧠 Pattern Learning System
Learns from successful API interactions and reuses patterns:
- SQLite-backed storage of successful patterns
- Fuzzy search by service, tags, or description
- Weighted scoring based on usage frequency
- Cross-session memory for faster iteration

### 🔗 Cross-Service Intelligence
Correlates data from multiple APIs automatically:
- Combine DataDog metrics + GitHub deployments
- Detect data inconsistencies across services
- Generate unified summaries from multiple sources
- Time-based correlation for incident analysis

### 📊 Enterprise Features
Production-ready capabilities for enterprise use:
- Comprehensive audit logging (who, what, when)
- Cost tracking per service/user
- Configurable rate limiting
- Circuit breaker pattern for resilience
- OAuth2 with automatic token refresh

### 🎯 Service Subject Matter Expertise (SME)
Structured knowledge base for each API:
- Endpoint catalogs with examples
- Query syntax and filter patterns
- Common use cases and best practices
- Enables intelligent API guidance

---

## Quick Start

### For MCP Server Usage (Connect to Claude Desktop)

**1. Install and Build**
```bash
git clone https://github.com/your-org/omni-api-mcp.git
cd omni-api-mcp
npm install
npm run build
```

**2. Configure Services**

Edit `config/services.json` to enable services:
```json
{
  "services": {
    "datadog": {
      "enabled": true,
      "baseUrl": "https://api.datadoghq.com",
      "auth": {
        "type": "custom",
        "headers": {
          "DD-API-KEY": "${DATADOG_API_KEY}",
          "DD-APPLICATION-KEY": "${DATADOG_APP_KEY}"
        }
      }
    }
  }
}
```

**3. Add Credentials to `.env`**
```bash
DATADOG_API_KEY=your_api_key
DATADOG_APP_KEY=your_app_key
```

**4. Connect to Claude Desktop**

Add to `~/Library/Application Support/Claude/claude_desktop_config.json`:
```json
{
  "mcpServers": {
    "omni-api": {
      "command": "node",
      "args": ["/absolute/path/to/omni-api-mcp/dist/index.js"]
    }
  }
}
```

**5. Restart Claude Desktop and start using!**

---

### For Development (Contributing to omni-api-mcp)

We use a **bulletproof Claude Code development workflow** with crash-proof context preservation.

**Read [QUICK_START.md](QUICK_START.md)** - it explains:
- ✅ How to start development with Claude Code
- ✅ Checkpoint system for crash recovery
- ✅ Session management and progress tracking
- ✅ Test-driven development workflow

**Key Development Files:**
- [CLAUDE.md](CLAUDE.md) - Auto-loaded project context (Anthropic best practice)
- [.claude-code/CHECKPOINT.md](.claude-code/CHECKPOINT.md) - Current development status
- [docs/development/DEVELOPMENT_STRATEGY.md](docs/development/DEVELOPMENT_STRATEGY.md) - Complete development workflow

---

## Documentation

All documentation is organized in [docs/](docs/) - start with [docs/INDEX.md](docs/INDEX.md).

### 🏗️ Architecture (Understanding the System)
- [LOCAL_STANDALONE_AGENT_MVP.md](docs/architecture/LOCAL_STANDALONE_AGENT_MVP.md) - Desktop app architecture (omni-agent)
- [PROVEN_TECH_STACK_RESEARCH.md](docs/architecture/PROVEN_TECH_STACK_RESEARCH.md) - Tech stack decisions
- [STRATEGIC_VALUE_ANALYSIS.md](docs/architecture/STRATEGIC_VALUE_ANALYSIS.md) - Why omni-api-mcp vs official MCP servers

### 💻 Development (Building & Contributing)
- [QUICK_START.md](QUICK_START.md) - Start development immediately
- [DEVELOPMENT_STRATEGY.md](docs/development/DEVELOPMENT_STRATEGY.md) - Bulletproof Claude Code workflow
- [ANTHROPIC_OFFICIAL_PRACTICES.md](docs/development/ANTHROPIC_OFFICIAL_PRACTICES.md) - Anthropic best practices
- [PARALLEL_DEVELOPMENT.md](PARALLEL_DEVELOPMENT.md) - Work on omni-api-mcp + omni-agent in parallel

### 🎯 Features (Implementation Specs)
- [dataset-discovery.md](docs/dataset-discovery.md) - Dataset discovery and service catalog ⭐
- [ENHANCEMENT_RESPONSE_SIZE_MANAGEMENT.md](docs/features/ENHANCEMENT_RESPONSE_SIZE_MANAGEMENT.md) - Response size safety system
- [FEATURE_SERVICE_SME_SYSTEM.md](docs/features/FEATURE_SERVICE_SME_SYSTEM.md) - Service expertise knowledge base
- [IMPLEMENTATION_EXAMPLE.md](docs/features/IMPLEMENTATION_EXAMPLE.md) - Feature implementation examples

### 📊 Examples (Real-World Use Cases)
- [DataDog Investigation](docs/examples/datadog-investigation/) - Real incident investigation example

---

## Project Structure

```
omni-api-mcp/
├── CLAUDE.md ⭐                   # Auto-loaded project context
├── QUICK_START.md ⭐              # Development quick start
├── README.md                      # You are here
│
├── .claude-code/ ⭐               # Bulletproof dev infrastructure
│   ├── CHECKPOINT.md              # Current development status
│   ├── PROGRESS.md                # Progress dashboard
│   └── checkpoints/               # Detailed task breakdowns
│
├── docs/ ⭐                       # Organized documentation
│   ├── INDEX.md                   # Documentation map
│   ├── architecture/              # System architecture
│   ├── development/               # Development guides
│   ├── features/                  # Feature specifications
│   └── examples/                  # Real-world examples
│
├── knowledge/ ⭐                  # Service SME knowledge base
│   └── datadog/                   # DataDog API expertise
│
├── src/                           # Source code
│   ├── tools/                     # MCP tool implementations
│   ├── engine/                    # Core API engine
│   ├── safety/                    # Response size management
│   ├── learning/                  # Pattern learning system
│   └── config/                    # Configuration system
│
├── config/                        # Service configurations
│   └── services.json              # 30+ API service configs
│
├── tests/                         # Test suite
├── data/                          # Runtime data (patterns DB)
└── archive/                       # Historical files
```

---

## Related Projects

### omni-agent (Desktop Application)

**omni-agent** is an Electron desktop application that provides a local AI interface to omni-api-mcp.

**Key Features:**
- 🖥️ Universal LLM client (Azure OpenAI, AWS Bedrock, GCP Vertex)
- 🔌 Multi-MCP server manager (connect to multiple MCP servers)
- 🤖 Agent orchestrator with safety controls
- 🔐 Enterprise OAuth2 authentication

See [docs/architecture/LOCAL_STANDALONE_AGENT_MVP.md](docs/architecture/LOCAL_STANDALONE_AGENT_MVP.md) for details.

**Parallel Development:** You can work on both projects simultaneously - see [PARALLEL_DEVELOPMENT.md](PARALLEL_DEVELOPMENT.md).

---

## Technology Stack

**Runtime & Language:**
- Node.js 20+ / TypeScript 5
- MCP SDK (`@modelcontextprotocol/sdk`)

**Core Dependencies:**
- `axios` - HTTP client for REST APIs
- `better-sqlite3` - Pattern learning storage
- `zod` - Schema validation
- `graphql` / `graphql-request` - GraphQL client

**Battle-Tested Libraries:**
- `fuse.js` - Fuzzy pattern search (65k+ stars)
- `cache-manager` - Production caching

---

## Development Phases

### Phase 1: Foundation (Current)
**Focus:** Enhance omni-api-mcp server
- [ ] Response Size Management (1A) - **CRITICAL**
- [ ] Pattern Learning System (1B)
- [ ] API Response Helpers (1C)
- [ ] Testing & Documentation (1D)

### Phase 2: Desktop Application
**Focus:** Build omni-agent (separate repo)
- [ ] Electron + MCP Client (2A)
- [ ] LLM Integration + OAuth2 (2B)
- [ ] React UI Components (2C)

### Phase 3: Agent Orchestration
**Focus:** Intelligent agent workflows
- [ ] Agent orchestrator with safety
- [ ] Pre-built agents for common tasks

### Phase 4: Polish & Distribution
**Focus:** Production readiness
- [ ] Comprehensive testing
- [ ] Documentation polish
- [ ] Packaging and distribution

See [.claude-code/PROGRESS.md](.claude-code/PROGRESS.md) for current status.

---

## MCP Tools Provided

### Generic API Tools
- `call_rest_api` - Call any REST API with automatic auth
- `call_graphql` - Execute GraphQL queries/mutations

### Discovery Tools
- `discover_datasets` - Discover available services with capabilities and metadata ⭐
- `introspect_graphql_schema` - Discover GraphQL schema
- `explore_rest_patterns` - Find REST endpoints
- `analyze_rest_response` - Analyze response structure

### Intelligence Tools
- `interpret_api_response` - Extract meaning from responses
- `summarize_multi_api_results` - Correlate multi-service data

### Learning Tools
- `save_api_pattern` - Save successful patterns
- `search_learned_patterns` - Find known patterns
- `get_service_stats` - Pattern learning statistics and success rates
- `get_system_health` - System health check

---

## Contributing

We follow **Anthropic's official Claude Code best practices** for development.

**Getting Started:**
1. Read [QUICK_START.md](QUICK_START.md)
2. Read [docs/development/DEVELOPMENT_STRATEGY.md](docs/development/DEVELOPMENT_STRATEGY.md)
3. Pick a task from [.claude-code/CHECKPOINT.md](.claude-code/CHECKPOINT.md)
4. Follow the Explore → Plan → Code → Commit workflow

**Development Workflow:**
```bash
# Start new feature
git checkout -b feature/response-size-manager

# Claude Code will auto-load CLAUDE.md for context
# Follow checkpoint tasks in .claude-code/checkpoints/

# Run tests
npm test

# Commit with checkpoint reference
git commit -m "feat: add response size estimator [Checkpoint 1A.1]"
```

---

## License

MIT License - See [LICENSE](LICENSE)

---

## Support & Community

- 📖 **Documentation:** [docs/INDEX.md](docs/INDEX.md)
- 🐛 **Issues:** [GitHub Issues](https://github.com/your-org/omni-api-mcp/issues)
- 💬 **Discussions:** [GitHub Discussions](https://github.com/your-org/omni-api-mcp/discussions)

---

## Acknowledgments

Built following industry standards and best practices:
- [MCP Specification](https://spec.modelcontextprotocol.io/)
- [Anthropic Claude Code Best Practices](https://docs.anthropic.com/claude-code)
- [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk)

---

**Version:** 2.0.0
**Last Updated:** 2025-10-23
**Status:** Phase 1 Development (Foundation)

Built with ❤️ for intelligent API orchestration in the MCP ecosystem.
