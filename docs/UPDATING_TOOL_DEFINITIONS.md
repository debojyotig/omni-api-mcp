# Updating Tool Definitions in Agent Apps

**Version**: 1.0
**Updated**: 2025-10-21
**For**: Ensuring enhanced tool descriptions are reflected in AI agents

---

## Quick Start

```bash
# 1. Build the updated code
npm run build

# 2. Verify tools are enhanced
node scripts/test-tool-definitions.js

# 3. Restart MCP server
npm run start  # or npm run dev

# 4. Reconnect your Agent app
# (see specific instructions below)
```

---

## How MCP Tool Definitions Work

### The Flow

```
┌─────────────────────────────────────────────────────────┐
│ 1. TypeScript Source                                     │
│    src/tools/generic/call-rest-api.ts                   │
│    └── static getDefinition() {                         │
│          description: `Enhanced with WHEN/WHAT/HOW...`  │
│        }                                                 │
└─────────────────────────────────────────────────────────┘
                          ↓ npm run build
┌─────────────────────────────────────────────────────────┐
│ 2. Compiled JavaScript                                   │
│    dist/tools/generic/call-rest-api.js                  │
└─────────────────────────────────────────────────────────┘
                          ↓ Server loads
┌─────────────────────────────────────────────────────────┐
│ 3. MCP Server (index.js)                                │
│    ToolRegistry loads all getDefinition() methods       │
│    Server responds to ListToolsRequest                  │
└─────────────────────────────────────────────────────────┘
                          ↓ Agent connects
┌─────────────────────────────────────────────────────────┐
│ 4. Agent App (Vercel AI SDK, Claude Desktop, etc.)     │
│    Requests tool list                                    │
│    Caches descriptions for session                       │
│    AI uses enhanced descriptions for tool selection     │
└─────────────────────────────────────────────────────────┘
```

---

## Step-by-Step Update Process

### Step 1: Build the Code

After editing tool descriptions in TypeScript:

```bash
cd /Users/debojyoti.ghosh/code/supply-chain-api-mcp

# Compile TypeScript to JavaScript
npm run build
```

**What this does**:
- Compiles `src/**/*.ts` → `dist/**/*.js`
- Includes your enhanced `getDefinition()` methods
- Creates ES modules in `dist/` folder

**Verify build succeeded**:
```bash
# Check build output
ls -la dist/tools/generic/call-rest-api.js

# Should show recent timestamp
```

### Step 2: Verify Tool Definitions

Run the test script to confirm enhancements are present:

```bash
node scripts/test-tool-definitions.js
```

**Expected output**:
```
Found 8 tools:

1. ✅ call_rest_api
   Sections: 5/5 (WHEN/WHAT/HOW/EXAMPLE/LIMITATIONS)

2. ✅ call_graphql
   Sections: 5/5 (WHEN/WHAT/HOW/EXAMPLE/LIMITATIONS)

...

Enhanced: 8/8 (100%)
```

**If you see ❌ or 🟡**:
- Tool definitions weren't built correctly
- Run `npm run build` again
- Check for TypeScript errors

### Step 3: Restart the MCP Server

**The MCP server loads tool definitions ONCE at startup**. You must restart it:

#### Development Mode (Recommended)

```bash
npm run dev
```

This uses `tsx watch` which:
- ✅ Auto-restarts on code changes
- ✅ No build step needed (runs TypeScript directly)
- ✅ Faster iteration

#### Production Mode

```bash
# Stop current server (Ctrl+C if running)
npm run start
```

This runs the compiled JavaScript from `dist/`:
- ✅ Faster startup
- ✅ Uses built code
- ❌ Requires build before each restart

### Step 4: Restart/Reconnect Your Agent App

**IMPORTANT**: The agent app caches tool definitions when it connects. You must force it to reconnect.

---

## Agent App-Specific Instructions

### For Vercel AI SDK

If you're using the MCP server with Vercel AI SDK:

#### Using `@modelcontextprotocol/sdk`

```typescript
// Your agent app code
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

// Create new client connection
const transport = new StdioClientTransport({
  command: 'node',
  args: ['/path/to/supply-chain-api-mcp/dist/index.js'],
});

const client = new Client({
  name: 'my-agent',
  version: '1.0.0',
}, {
  capabilities: {},
});

await client.connect(transport);

// Request tool list (gets fresh definitions)
const tools = await client.request({
  method: 'tools/list'
}, ListToolsResultSchema);

console.log('Tools loaded:', tools.tools.length);
```

**To get updated definitions**:
1. **Stop your agent app** (Ctrl+C or kill process)
2. **Restart your agent app** - it will reconnect to MCP server
3. New tool definitions are fetched automatically

#### Using Vercel AI SDK `ai` package

```typescript
import { createAI } from 'ai';
import { mcpTools } from './mcp-tools'; // Your MCP integration

// The createAI() function may cache tools
// Clear cache by:
const ai = createAI({
  tools: await mcpTools.refreshTools(), // Force refresh
  // ... other config
});
```

### For Claude Desktop

If using Claude Desktop with MCP:

1. **Locate Claude Desktop config**:
   ```bash
   # macOS
   ~/Library/Application Support/Claude/claude_desktop_config.json

   # Linux
   ~/.config/Claude/claude_desktop_config.json

   # Windows
   %APPDATA%\Claude\claude_desktop_config.json
   ```

2. **Your config should reference the MCP server**:
   ```json
   {
     "mcpServers": {
       "supply-chain-api": {
         "command": "node",
         "args": ["/path/to/supply-chain-api-mcp/dist/index.js"]
       }
     }
   }
   ```

3. **Restart Claude Desktop** to reload tool definitions:
   - **macOS**: Quit (Cmd+Q) and reopen
   - **Windows**: Close all windows and reopen
   - **Linux**: Kill process and restart

4. **Verify new definitions loaded**:
   - Ask Claude: "What tools do you have available?"
   - Check if descriptions show "WHEN TO USE" sections

### For Custom MCP Clients

If you built a custom MCP client:

```javascript
// Force tool list refresh
async function refreshMCPTools(client) {
  // Request fresh tool list
  const response = await client.request({
    method: 'tools/list'
  });

  console.log('Loaded tools:', response.tools.length);

  // Cache new definitions
  return response.tools;
}

// Call after MCP server restart
const tools = await refreshMCPTools(mcpClient);
```

---

## Troubleshooting

### Problem: Agent still shows old descriptions

**Symptoms**:
- Tool descriptions don't include "WHEN TO USE" sections
- Examples are missing
- Old behavior persists

**Solutions**:

1. **Verify build completed**:
   ```bash
   npm run build
   node scripts/test-tool-definitions.js
   ```

2. **Check MCP server is using built code**:
   ```bash
   # Make sure you're running from dist/
   npm run start  # runs: node dist/index.js
   ```

3. **Force agent reconnection**:
   - Kill agent process completely
   - Clear any tool caches
   - Restart agent from scratch

4. **Check MCP server logs**:
   ```bash
   # When server starts, you should see:
   Registered 8 tools: call_rest_api, call_graphql, ...
   ```

### Problem: TypeScript compilation errors

**Symptoms**:
- `npm run build` fails
- Missing types or syntax errors

**Solutions**:

1. **Check TypeScript version**:
   ```bash
   npm list typescript
   # Should be: typescript@5.9.3
   ```

2. **Clean build**:
   ```bash
   rm -rf dist/
   npm run build
   ```

3. **Check for syntax errors** in `getDefinition()` methods:
   - Ensure template literals use backticks: `` ` ``
   - Check for unescaped quotes
   - Verify JSON examples are valid

### Problem: Tools not showing up

**Symptoms**:
- `tools/list` returns fewer than 8 tools
- Specific tools missing

**Possible causes**:

1. **Learning engine not initialized**:
   - Tools: `save_api_pattern`, `search_learned_patterns`, `get_service_stats`
   - These require pattern learning to be enabled
   - Check server logs for initialization errors

2. **Build incomplete**:
   ```bash
   # Verify all tool files exist
   ls dist/tools/generic/*.js
   ls dist/tools/discovery/*.js
   ls dist/tools/learning/*.js
   ```

3. **Registration error**:
   - Check [`src/tools/registry.ts`](../src/tools/registry.ts) for errors
   - Ensure all tools are imported and registered

---

## Verification Checklist

Use this checklist to ensure updates are reflected:

- [ ] **Build completed**: `npm run build` succeeded
- [ ] **Test passed**: `node scripts/test-tool-definitions.js` shows 100% enhanced
- [ ] **Server restarted**: MCP server is running latest code
- [ ] **Agent restarted**: Agent app reconnected to server
- [ ] **Tools loaded**: Agent shows 8 tools (or expected number)
- [ ] **Descriptions enhanced**: Tool descriptions include WHEN/WHAT/HOW sections
- [ ] **Functionality works**: Tools execute correctly with new descriptions

---

## Development Workflow

### Recommended Setup for Iterative Development

```bash
# Terminal 1: Run MCP server in watch mode
npm run dev

# Terminal 2: Monitor server output
tail -f logs/mcp-server.log  # if you have logging

# Terminal 3: Test and iterate
# Edit src/tools/generic/call-rest-api.ts
# Server auto-restarts (tsx watch)
# Reconnect agent to test
```

### Quick Test Command

```bash
# One-liner to build and verify
npm run build && node scripts/test-tool-definitions.js && echo "✅ Ready to restart server"
```

---

## FAQ

### Q: Do I need to restart the agent every time?

**A**: Yes, if the agent caches tool definitions. Most MCP clients cache tools when they connect to avoid repeated requests.

### Q: Can I hot-reload tool definitions?

**A**: No, MCP protocol doesn't support hot-reloading. You must:
1. Restart MCP server (loads new code)
2. Reconnect agent (fetches new definitions)

### Q: How often should I update tool descriptions?

**A**: Update when:
- Adding new features to tools
- Fixing common user errors (add to LIMITATIONS)
- Discovering better examples
- User feedback suggests confusion

### Q: Will this break existing agent integrations?

**A**: No. Enhanced descriptions are backward compatible:
- All tools have the same names
- Input schemas unchanged
- Only descriptions are enhanced
- Agents that ignore descriptions still work

### Q: How do I test tool selection accuracy?

**A**: Test with your agent:

```
User: "I want to get Bitcoin price from CoinGecko"

# Agent should select: call_rest_api
# Why: "WHEN TO USE" mentions "specific data from a known service"

User: "What GraphQL queries are available?"

# Agent should select: introspect_graphql_schema
# Why: "WHEN TO USE" mentions "discover available fields"
```

---

## See Also

- [VERCEL_AI_SDK_INTEGRATION.md](VERCEL_AI_SDK_INTEGRATION.md) - Full enhancement plan
- [PHASE_5_SUMMARY.md](PHASE_5_SUMMARY.md) - Phase 5 overview
- [Session 17 Checkpoint](../checkpoints/5.2-ai-friendly-tool-descriptions.md) - Implementation details
- [MCP Protocol Spec](https://spec.modelcontextprotocol.io/) - Official MCP documentation

---

**Document Version**: 1.0
**Last Updated**: 2025-10-21
**Status**: ✅ Complete
