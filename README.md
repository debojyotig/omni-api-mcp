# Supply Chain API MCP Server

A self-discovering, adaptive MCP (Model Context Protocol) server for triaging supply chain incidents across undocumented APIs.

## Overview

This MCP server enables AI agents to intelligently investigate supply chain data issues by providing tools to explore, correlate, and analyze data across multiple undocumented REST and GraphQL APIs—without requiring comprehensive API documentation upfront.

### Key Innovation

Unlike traditional API integration approaches, this server uses **meta-tools** that can:
- Work with undocumented APIs with minimal configuration
- Dynamically discover API structures on-the-fly
- Learn from successful interactions
- Intelligently correlate data across multiple systems
- Provide root cause analysis for incidents

## Features

### Core Capabilities

- **🔍 Self-Discovery**: Automatically explore and understand undocumented REST and GraphQL APIs
- **🔗 Data Correlation**: Correlate member/order data across multiple services to identify inconsistencies
- **📊 Timeline Reconstruction**: Trace order/entity timelines across systems to find where issues occurred
- **✅ Data Validation**: Validate entity consistency across systems based on business rules
- **📚 Pattern Learning**: Learn from successful API interactions to improve performance over time
- **🛡️ Resilience**: Built-in circuit breakers, retry logic, and intelligent error recovery

### Generic API Tools

- `call_rest_api` - Call any REST endpoint with automatic authentication
- `call_graphql` - Execute any GraphQL query or mutation

### Discovery Tools

- `introspect_graphql_schema` - Discover GraphQL schema structure
- `explore_rest_patterns` - Find REST endpoints using common patterns
- `analyze_rest_response` - Analyze response structure and infer schema

### Diagnostic Tools

- `correlate_member_data` - Compare member data across services
- `trace_order_timeline` - Reconstruct event timeline for orders
- `validate_data_consistency` - Validate entity data against business rules

### Learning Tools

- `save_api_pattern` - Save successful API patterns
- `search_learned_patterns` - Search for known working patterns
- `get_service_stats` - Get service health and statistics

## Quick Start

### Prerequisites

- Node.js 20+
- npm or yarn
- Access to supply chain APIs

### Installation

```bash
# Clone the repository
git clone https://github.com/your-org/supply-chain-api-mcp.git
cd supply-chain-api-mcp

# Install dependencies
npm install

# Copy configuration templates
cp config/services.example.json config/services.json
cp .env.example .env
```

### Configuration

1. **Configure Services** (`config/services.json`):

```json
{
  "version": "1.0",
  "services": {
    "orders": {
      "name": "Orders Service",
      "type": "rest",
      "enabled": true,
      "baseUrl": "https://api.orders.example.com",
      "auth": {
        "type": "bearer",
        "tokenEnvVar": "ORDERS_API_TOKEN"
      }
    }
  }
}
```

2. **Add Credentials** (`.env`):

```bash
ORDERS_API_TOKEN=your_api_token_here
CATALOG_API_KEY=your_api_key_here
```

3. **Validate Configuration**:

```bash
npm run validate-config
```

### Running the Server

```bash
# Start the MCP server
npm start

# Or in development mode
npm run dev
```

### Connect to Claude Desktop

Add to your Claude Desktop configuration (`~/Library/Application Support/Claude/claude_desktop_config.json` on macOS):

```json
{
  "mcpServers": {
    "supply-chain-api": {
      "command": "node",
      "args": ["/path/to/supply-chain-api-mcp/dist/index.js"],
      "env": {
        "CONFIG_PATH": "/path/to/config/services.json"
      }
    }
  }
}
```

## Usage Examples

### Example 1: Investigate Missing Order

```
User: "Member 12345 says order ORD-999 is missing"

AI Agent:
1. Calls call_rest_api to get member from orders service
2. Searches for ORD-999 in orders service (404 - not found)
3. Calls call_graphql to check catalog service (found!)
4. Calls trace_order_timeline to reconstruct timeline
5. Identifies: Order created in catalog but never synced to orders
6. Diagnosis: "Sync failure at 10:10 AM. Check sync service logs."
```

### Example 2: Data Inconsistency

```
User: "Member email is different across systems"

AI Agent:
1. Calls correlate_member_data for member 12345
2. Finds email differs: orders has old@example.com, others have new@example.com
3. Diagnosis: "Orders service has stale email. Trigger manual sync."
```

### Example 3: API Discovery

```
User: "Can you check the inventory for product PROD-001?"

AI Agent:
1. Service is undocumented, calls explore_rest_patterns
2. Discovers /api/v1/products/{id} endpoint
3. Calls endpoint and gets inventory data
4. Saves pattern for future use
```

See [docs/EXAMPLES.md](docs/EXAMPLES.md) for more detailed scenarios.

## Documentation

### Core Documentation

- **[Design Document](docs/DESIGN.md)** - Complete architecture and design decisions
- **[API Reference](docs/API.md)** - Detailed tool documentation
- **[Configuration Guide](docs/CONFIGURATION.md)** - Setup and configuration
- **[Examples](docs/EXAMPLES.md)** - Real-world usage scenarios
- **[LLM Considerations](docs/LLM_CONSIDERATIONS.md)** - LLM choice impact and optimization
- **[Best Practices](docs/BEST_PRACTICES.md)** - Development and deployment best practices

### Quick Links

- [Service Configuration Schema](docs/CONFIGURATION.md#service-registry-configuration)
- [Authentication Setup](docs/CONFIGURATION.md#authentication-configuration)
- [Tool API Reference](docs/API.md)
- [Troubleshooting](docs/CONFIGURATION.md#troubleshooting)

## Architecture

```
┌─────────────────────────────────────────────┐
│         Triaging Chat Client (AI)           │
│              (Claude, etc.)                 │
└───────────────────┬─────────────────────────┘
                    │ MCP Protocol
┌───────────────────┴─────────────────────────┐
│       Supply Chain API MCP Server           │
├─────────────────────────────────────────────┤
│  Tools → Engine → Storage → APIs            │
└───────────────────┬─────────────────────────┘
                    │
    ┌───────────────┼───────────────┐
    │               │               │
┌───▼────┐    ┌────▼─────┐   ┌────▼─────┐
│Orders  │    │ Catalog  │   │Fulfillment│
│  API   │    │   API    │   │   API     │
└────────┘    └──────────┘   └──────────┘
```

Key Components:
- **Tool Layer**: MCP tools exposed to AI
- **Engine Layer**: Client management, auth, discovery, caching
- **Storage Layer**: Pattern learning, schema caching
- **API Layer**: Your supply chain APIs

## Key Technologies

- **Language**: TypeScript
- **Protocol**: MCP (Model Context Protocol)
- **Runtime**: Node.js 20+
- **Core Dependencies**:
  - `@modelcontextprotocol/sdk` - MCP SDK
  - `axios` - HTTP client
  - `graphql` / `graphql-request` - GraphQL client
  - `zod` - Schema validation
  - `better-sqlite3` - Pattern storage
- **Library Integrations** (Using established libraries over custom implementations):
  - `fuse.js` - Fuzzy pattern matching (65k+ stars, battle-tested)
  - `cache-manager` - Production-ready caching with multiple backends
  - `@xenova/transformers` - Semantic search with embeddings (optional)

## Security

- ✅ Environment-based credential management
- ✅ PII redaction in logs
- ✅ HTTPS-only API communication
- ✅ OAuth 2.0 support with token refresh
- ✅ Configurable rate limiting
- ✅ Circuit breaker pattern for resilience

See [Configuration Guide - Security](docs/CONFIGURATION.md#security-best-practices) for details.

## Performance Features

- **Parallel Requests**: Execute independent API calls concurrently
- **Intelligent Caching**: Cache schemas, patterns, and optionally responses
- **Circuit Breakers**: Prevent cascading failures
- **Rate Limiting**: Respect API rate limits
- **Retry Logic**: Exponential backoff with jitter

## LLM Compatibility

The server works with any MCP-compatible LLM, but effectiveness varies:

- **✅ Recommended**: Claude 3.5 Sonnet, GPT-4 Turbo, Gemini 1.5 Pro
  - Excellent tool orchestration
  - Strong reasoning for root cause analysis
  - Effective API discovery

- **⚠️ Acceptable**: Claude 3 Haiku, GPT-3.5 Turbo
  - Good for simple queries
  - Works well with learned patterns
  - Limited complex reasoning

See [LLM Considerations](docs/LLM_CONSIDERATIONS.md) for detailed analysis.

## Development

### Project Structure

```
supply-chain-api-mcp/
├── src/
│   ├── tools/          # MCP tool implementations
│   ├── engine/         # Core engine (clients, auth, discovery)
│   ├── storage/        # Pattern storage
│   ├── config/         # Configuration loading
│   └── types/          # TypeScript types
├── config/             # Configuration files
├── docs/               # Documentation
├── tests/              # Tests
└── scripts/            # Utility scripts
```

### Building

```bash
# Build TypeScript
npm run build

# Watch mode
npm run dev

# Type checking
npm run type-check

# Linting
npm run lint
```

### Testing

```bash
# Run all tests
npm test

# Unit tests only
npm run test:unit

# Integration tests
npm run test:integration

# Watch mode
npm run test:watch
```

### Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Make your changes
4. Add tests
5. Run linting and tests (`npm run lint && npm test`)
6. Commit your changes (`git commit -m 'Add amazing feature'`)
7. Push to the branch (`git push origin feature/amazing-feature`)
8. Open a Pull Request

See [Best Practices](docs/BEST_PRACTICES.md) for coding standards.

## Deployment

### Docker

```bash
# Build image
docker build -t supply-chain-api-mcp .

# Run container
docker run -d \
  --name supply-chain-mcp \
  -v $(pwd)/config:/app/config \
  -v $(pwd)/.env:/app/.env \
  supply-chain-api-mcp
```

### Docker Compose

```yaml
version: '3.8'
services:
  mcp-server:
    build: .
    volumes:
      - ./config:/app/config
      - ./data:/app/data
    env_file:
      - .env
    restart: unless-stopped
```

### Production Checklist

- [ ] Use production LLM (Claude 3.5 Sonnet / GPT-4 Turbo)
- [ ] Configure all service credentials in `.env`
- [ ] Enable PII redaction
- [ ] Set up monitoring and logging
- [ ] Configure rate limits appropriately
- [ ] Use Redis or SQLite for pattern storage
- [ ] Set up health checks
- [ ] Review security configuration
- [ ] Test failover scenarios
- [ ] Document operational procedures

## Monitoring

### Metrics

The server collects:
- Request count per service
- Success/failure rates
- Response times (p50, p95, p99)
- Circuit breaker state changes
- Cache hit rates
- Pattern usage statistics

### Health Checks

```bash
# Check server health
curl http://localhost:3000/health

# Get service stats
# Use get_service_stats tool through AI
```

## Troubleshooting

### Common Issues

**Problem**: Cannot connect to API
- Check network connectivity
- Verify URL in configuration
- Check firewall rules

**Problem**: 401 Unauthorized
- Verify credentials in `.env`
- Check token expiration
- Confirm correct auth type

**Problem**: Rate limiting errors
- Reduce `requestsPerSecond` in config
- Enable request queuing

See [Configuration Guide - Troubleshooting](docs/CONFIGURATION.md#troubleshooting) for more.

## Roadmap

### Phase 1 (Current)
- ✅ Core MCP server implementation
- ✅ Generic API tools
- ✅ Discovery tools
- ✅ Diagnostic tools
- ✅ Pattern learning
- ✅ Comprehensive documentation

### Phase 2
- [ ] GraphQL subscription support
- [ ] Advanced pattern recognition with ML
- [ ] Multi-tenant support
- [ ] Web dashboard for configuration
- [ ] Plugin system for custom tools

### Phase 3
- [ ] Workflow automation
- [ ] Enhanced security (mTLS, field-level encryption)
- [ ] API mocking for testing
- [ ] Advanced analytics
- [ ] Self-healing capabilities

## License

[MIT License](LICENSE)

## Support

- **Documentation**: [docs/](docs/)
- **Issues**: [GitHub Issues](https://github.com/your-org/supply-chain-api-mcp/issues)
- **Discussions**: [GitHub Discussions](https://github.com/your-org/supply-chain-api-mcp/discussions)

## Acknowledgments

Built following MCP best practices and industry standards:
- [MCP Specification](https://spec.modelcontextprotocol.io/)
- [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk)
- Circuit Breaker pattern based on [Martin Fowler's design](https://martinfowler.com/bliki/CircuitBreaker.html)

## Citation

If you use this MCP server in your work, please cite:

```
Supply Chain API MCP Server
https://github.com/your-org/supply-chain-api-mcp
```

---

**Built with** ❤️ **for supply chain incident triaging**

**Version**: 1.0.0
**Last Updated**: 2025-10-17
