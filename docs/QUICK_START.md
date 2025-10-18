# Quick Start Guide

Get up and running with the Supply Chain API MCP Server in 10 minutes.

## Prerequisites

- Node.js 20+
- npm or yarn
- Access to at least one supply chain API
- Claude Desktop or other MCP-compatible client

## Installation

### 1. Clone and Install

```bash
git clone https://github.com/your-org/supply-chain-api-mcp.git
cd supply-chain-api-mcp
npm install
```

### 2. Configure Services

```bash
cp config/services.example.json config/services.json
```

Edit `config/services.json`:

```json
{
  "version": "1.0",
  "services": {
    "orders": {
      "name": "Orders API",
      "type": "rest",
      "enabled": true,
      "baseUrl": "https://api.orders.yourcompany.com",
      "auth": {
        "type": "bearer",
        "tokenEnvVar": "ORDERS_API_TOKEN"
      }
    }
  }
}
```

### 3. Add Credentials

```bash
cp .env.example .env
```

Edit `.env`:

```bash
ORDERS_API_TOKEN=your_token_here
```

### 4. Validate Configuration

```bash
npm run validate-config
```

Should output:
```
✓ Configuration is valid
✓ All environment variables found
✓ All service URLs are valid
```

### 5. Build and Start

```bash
npm run build
npm start
```

## Connect to Claude Desktop

### macOS/Linux

Edit `~/Library/Application Support/Claude/claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "supply-chain": {
      "command": "node",
      "args": ["/absolute/path/to/supply-chain-api-mcp/dist/index.js"]
    }
  }
}
```

### Windows

Edit `%APPDATA%\Claude\claude_desktop_config.json` with the same content.

### Restart Claude Desktop

The MCP server will now be available in Claude.

## First Test

Ask Claude:

```
Can you check if you can access the orders API? Try getting member info for ID 12345.
```

Claude should use the `call_rest_api` tool to fetch the data.

## Common First Tasks

### 1. Explore an Undocumented API

```
I have a new inventory service but no documentation. Can you explore what endpoints are available?
```

Claude will:
1. Try GraphQL introspection
2. If REST, explore common patterns
3. Return discovered endpoints

### 2. Investigate a Missing Order

```
Member 12345 reports that order ORD-999 is missing. Can you investigate?
```

Claude will:
1. Check orders service
2. Check catalog service
3. Trace timeline
4. Identify root cause

### 3. Find Data Inconsistencies

```
Check if member 12345's data is consistent across all services.
```

Claude will:
1. Fetch member from all services
2. Compare data points
3. Report inconsistencies

## Troubleshooting

### "Configuration file not found"

Make sure `config/services.json` exists and is valid JSON.

### "Environment variable not found"

Check that all variables referenced in config are in `.env` file.

### "Cannot connect to API"

1. Check network connectivity
2. Verify URL in configuration
3. Test with curl: `curl https://your-api-url`
4. Check firewall/VPN

### "401 Unauthorized"

1. Verify token in `.env` is correct
2. Check token hasn't expired
3. Confirm auth type matches API requirements

## Next Steps

- **[Configuration Guide](CONFIGURATION.md)** - Detailed configuration options
- **[API Reference](API.md)** - All available tools
- **[Examples](EXAMPLES.md)** - Usage examples
- **[Best Practices](BEST_PRACTICES.md)** - Production deployment

## Getting Help

- Check [Troubleshooting](CONFIGURATION.md#troubleshooting)
- Review [Examples](EXAMPLES.md)
- Open [GitHub Issue](https://github.com/your-org/supply-chain-api-mcp/issues)

---

**Estimated Time**: 10 minutes
**Difficulty**: Beginner
