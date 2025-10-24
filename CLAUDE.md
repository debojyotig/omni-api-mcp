# omni-api-mcp: MCP Server for Intelligent API Orchestration

> **Note**: This is a CLAUDE.md file - Claude Code automatically reads this for project context.

## What This Project Is

**omni-api-mcp** is an intelligent Model Context Protocol (MCP) server that provides a unified gateway to 30+ enterprise APIs (DataDog, GitHub, ServiceNow, etc.) with built-in intelligence:

- **Response Size Management** - Prevents crashes from large API responses
- **Pattern Learning** - Learns successful API patterns across sessions
- **Cross-Service Correlation** - Combines data from multiple APIs intelligently
- **Enterprise Features** - Audit logging, cost tracking, rate limiting

**Strategic Position**: API Gateway pattern for MCP ecosystem (orchestration layer, not competitor to official MCP servers)

## Project Structure

```
omni-api-mcp/
├── src/
│   ├── index.ts                  # Main MCP server entry
│   ├── config/                   # Service configurations
│   ├── engine/                   # Core API engine
│   ├── tools/                    # MCP tool implementations
│   ├── safety/                   # Response size management
│   └── learning/                 # Pattern learning system
├── docs/                         # Design documentation
│   ├── LOCAL_STANDALONE_AGENT_MVP.md       # Desktop app design
│   ├── PROVEN_TECH_STACK_RESEARCH.md       # Tech stack decisions
│   ├── STRATEGIC_VALUE_ANALYSIS.md         # Product strategy
│   └── DEVELOPMENT_STRATEGY.md             # This development plan
├── config/
│   └── services.json            # API service configurations
└── tests/                       # Tests
```

## Current Status

**Phase**: Foundation (Phase 1) - 25% complete
**Progress**: See `.claude-code/PROGRESS.md`

### Completed
- [x] Core MCP server with 30+ API integrations
- [x] Service configuration system
- [x] Basic authentication providers
- [x] **Response Size Management system** ✅ (Workstream 1A - completed 2025-10-24)
  - 3-strategy size estimation (historical, parametric, heuristic)
  - Automatic optimization suggestions
  - get_response_statistics MCP tool
  - Complete API documentation

### In Progress
- [ ] **SME System** (Workstream 1B - ready to start)
  - Knowledge base loader for existing 2,442-line DataDog knowledge base
  - Query validator with error correction
  - Smart query suggester (intent → query)
  - 4 new MCP tools (validate, suggest, explain, capabilities)

### Planned
- [ ] API Response Helpers (Workstream 1C)
- [ ] Testing & Documentation (Workstream 1D)

### Not Started
- [ ] Desktop application (separate repo: omni-agent)
- [ ] Agent orchestration
- [ ] Production distribution

## Tech Stack

- **Runtime**: Node.js 18+, TypeScript 5
- **MCP SDK**: `@modelcontextprotocol/sdk`
- **Database**: SQLite (better-sqlite3) for pattern learning
- **Testing**: Jest
- **Build**: TypeScript compiler

## Key Design Decisions

1. **Separate Projects**: omni-api-mcp (server) + omni-agent (desktop app) as independent repos
2. **API Gateway Pattern**: Orchestration layer complementing official MCP servers
3. **Configuration-Driven**: Add services via JSON, not code
4. **Safety First**: Response size prediction prevents crashes
5. **Learning System**: Stores successful patterns in SQLite

## How to Work with This Codebase

### Setup
```bash
npm install
npm run build
npm test
```

### Development Workflow (Anthropic Best Practice)
1. **Explore** - Read relevant files first
2. **Plan** - Create a plan before coding (use TodoWrite)
3. **Code** - Implement iteratively with tests
4. **Commit** - Frequent commits with checkpoint references

### Key Files to Know

**Core Engine**:
- `src/index.ts` - MCP server main entry
- `src/engine/api-engine.ts` - API request orchestration
- `src/engine/auth-providers/` - Authentication implementations

**Tools** (MCP tool definitions):
- `src/tools/call-rest-api.ts` - Main REST API tool
- `src/tools/call-graphql.ts` - GraphQL API tool
- `src/tools/interpret-api-response.ts` - Response interpretation
- `src/tools/summarize-multi-api-results.ts` - Cross-service correlation

**Configuration**:
- `config/services.json` - Service definitions (30+ APIs)
- `src/config/loader.ts` - Config validation & loading

### Testing
```bash
npm test                    # Unit tests
npm run test:integration   # Integration tests
npm run test:coverage      # Coverage report
```

### Code Style
- TypeScript strict mode enabled
- ESLint + Prettier configured
- Prefer explicit types over `any`
- Use async/await (not callbacks)

## Related Projects

**omni-agent** (separate repo, not yet created)
- Electron desktop application
- Uses omni-api-mcp as subprocess via MCP protocol
- Multi-LLM support (Azure, AWS, GCP)
- Agent orchestration with safety

## Important Context Documents

### Design Documents (in `docs/`)

1. **LOCAL_STANDALONE_AGENT_MVP.md**
   - Desktop application architecture
   - Universal LLM client (Azure/AWS/GCP)
   - Multi-MCP server manager
   - Agent orchestrator with safety

2. **PROVEN_TECH_STACK_RESEARCH.md**
   - electron-vite boilerplate (recommended)
   - Multi-MCP server patterns from Claude Desktop
   - shadcn/ui component library
   - Production examples (Slack, VS Code)

3. **STRATEGIC_VALUE_ANALYSIS.md**
   - Why omni-api-mcp vs official MCP servers?
   - API Gateway pattern justification
   - Enterprise value propositions
   - Competitive advantages

4. **DEVELOPMENT_STRATEGY.md**
   - Multi-session development workflow
   - Checkpoint system for crash recovery
   - Parallel workstream coordination
   - Context preservation system

### Design Principles

**Response Size Management**:
- Predict response size before API call
- Auto-optimize (reduce limits, narrow time ranges)
- Abort if response would exceed 25k tokens
- Track actual sizes for better predictions

**Pattern Learning**:
- Save successful API patterns to SQLite
- Search by service, tags, query text
- Fuzzy matching with weighted scoring
- Learn from both successes and failures

**Cross-Service Intelligence**:
- Correlate data from multiple APIs
- Detect inconsistencies automatically
- Generate unified summaries
- Time-based correlation

## Development Phases

### Phase 1: Foundation (Current)
**Focus**: Enhance omni-api-mcp server
**Workstreams**:
- 1A: Response Size Management
- 1B: Pattern Learning
- 1C: API Response Helpers
- 1D: Testing & Documentation

### Phase 2: Desktop Application
**Focus**: Build omni-agent (new repo)
**Workstreams**:
- 2A: Electron + MCP client
- 2B: LLM integration + OAuth2
- 2C: React UI components

### Phase 3: Agent Orchestration
**Focus**: Intelligent agent workflows
**Implementation**: Agent orchestrator with pre-built agents

### Phase 4: Polish & Distribution
**Focus**: Production readiness
**Tasks**: Testing, docs, packaging

## Common Tasks

### Add a New API Service
1. Add to `config/services.json`:
   ```json
   {
     "id": "my-api",
     "name": "My API",
     "baseUrl": "https://api.example.com",
     "authentication": { "type": "bearer", ... }
   }
   ```
2. Test with `call_rest_api` tool
3. Document in knowledge base (optional)

### Run MCP Server Locally
```bash
npm run build
node dist/index.js
```

### Connect Claude Desktop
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

## Known Issues & Gotchas

1. **Large Responses**: Some DataDog queries can return 200k+ tokens
   - Solution: Use aggregate endpoints, not search
   - Always check response size estimate first

2. **Authentication**: OAuth2 tokens expire
   - Solution: Implement token refresh in auth providers

3. **Rate Limiting**: APIs have different rate limits
   - Solution: Implement per-service rate limiting

## Dependencies

**Production**:
- `@modelcontextprotocol/sdk` - MCP protocol
- `axios` - HTTP client
- `better-sqlite3` - Pattern storage
- `ajv` - JSON schema validation

**Development**:
- `typescript` - Type safety
- `jest` - Testing
- `eslint` + `prettier` - Code quality

## Questions or Issues?

- Design questions: See `docs/` folder
- Technical issues: Check `.claude-code/sessions/latest.md`
- Progress: See `.claude-code/PROGRESS.md`

---

## For Claude Code: Current Work Context

**Current Checkpoint**: See `.claude-code/CHECKPOINT.md`
**Last Session**: See `.claude-code/sessions/latest.md`
**Progress**: See `.claude-code/PROGRESS.md`

When starting work:
1. Read current checkpoint
2. Review last session log
3. Verify tests pass: `npm test`
4. Continue from checkpoint tasks
