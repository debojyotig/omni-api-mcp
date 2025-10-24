# Proven Tech Stack & Architecture Research

## Executive Summary

This document outlines proven, production-ready technologies and architecture patterns for building the Omni-API Agent desktop application. All recommendations are based on open-source projects from companies like Anthropic, Microsoft, Slack, and the broader Electron ecosystem.

**Key Finding**: The architecture we designed aligns perfectly with industry standards used by Claude Desktop, VS Code, and Cursor IDE for MCP integration.

---

## 1. Recommended Boilerplate Projects

### Option A: electron-vite (Modern, Fast - **RECOMMENDED**)

**Repository**: https://github.com/electron-vite/electron-vite
**Stars**: Growing rapidly in 2024
**Use Case**: Ideal for new projects prioritizing speed and modern tooling

#### Why electron-vite?

✅ **Speed**: 10-20x faster development server startup and HMR compared to webpack
✅ **Modern**: Uses native ES modules, modern JavaScript features
✅ **Minimal Config**: Works out of the box with sensible defaults
✅ **Framework Agnostic**: Supports React, Vue, Svelte
✅ **Production Ready**: Built-in optimization, minification, code protection
✅ **TypeScript First**: Full TypeScript support with zero configuration

#### Tech Stack
```
- Electron (Desktop framework)
- Vite (Build tool - ultra-fast)
- React 18 (UI framework)
- TypeScript (Type safety)
- TailwindCSS (Styling)
- Electron Builder (Packaging)
```

#### Quick Start
```bash
npm create @quick-start/electron@latest omni-agent
cd omni-agent
npm install
npm run dev
```

#### Project Structure
```
omni-agent/
├── src/
│   ├── main/           # Electron main process
│   │   ├── index.ts    # Main entry
│   │   └── ipc.ts      # IPC handlers
│   ├── preload/        # Preload scripts
│   │   └── index.ts    # Context bridge
│   └── renderer/       # React app
│       ├── App.tsx
│       └── main.tsx
├── electron.vite.config.ts
├── package.json
└── tsconfig.json
```

#### Build Commands
```json
{
  "scripts": {
    "dev": "electron-vite dev",
    "build": "electron-vite build",
    "preview": "electron-vite preview",
    "build:mac": "npm run build && electron-builder --mac",
    "build:win": "npm run build && electron-builder --win",
    "build:linux": "npm run build && electron-builder --linux"
  }
}
```

---

### Option B: electron-react-boilerplate (Mature, Battle-tested)

**Repository**: https://github.com/electron-react-boilerplate/electron-react-boilerplate
**Stars**: 23,000+ (most popular)
**Docs**: https://electron-react-boilerplate.js.org/
**Use Case**: Enterprise projects needing comprehensive, proven setup

#### Why electron-react-boilerplate?

✅ **Battle-tested**: Used by thousands of production apps
✅ **Comprehensive**: Includes testing (Jest), linting, CI/CD templates
✅ **Well-documented**: Extensive docs and active community
✅ **Opinionated**: Best practices baked in
✅ **Proven**: 5+ years of production use

#### Tech Stack
```
- Electron (Desktop framework)
- React 18 (UI framework)
- Webpack 5 (Build tool)
- React Router (Routing)
- TypeScript (Type safety)
- Jest (Testing)
- ESLint + Prettier (Code quality)
- Electron Builder (Packaging)
```

#### Quick Start
```bash
git clone --depth 1 --branch main \
  https://github.com/electron-react-boilerplate/electron-react-boilerplate.git omni-agent
cd omni-agent
npm install
npm start
```

#### Key Features
- Hot Module Replacement (HMR)
- Production optimization out of the box
- Testing setup with Jest
- DevTools integration
- Code signing templates
- Auto-update support

---

### Recommendation: **Use electron-vite**

For this project, I recommend **electron-vite** because:

1. **Speed Matters**: Fast development cycle critical for iteration
2. **Modern Stack**: Aligns with Vite ecosystem (industry trend in 2024)
3. **Lightweight**: Minimal configuration means faster onboarding
4. **MCP Ready**: Simple to integrate Node.js modules
5. **Future-proof**: Vite is the future (webpack is maintenance mode)

However, if your organization prefers battle-tested, comprehensive solutions with extensive documentation, choose **electron-react-boilerplate**.

---

## 2. Multi-MCP Server Architecture (Industry Patterns)

### Claude Desktop's Architecture

**Source**: Anthropic's Claude Desktop (production app with MCP support)

#### Configuration File
`~/Library/Application Support/Claude/claude_desktop_config.json`

```json
{
  "mcpServers": {
    "filesystem": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "/Users/me/Desktop"]
    },
    "github": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-github"],
      "env": {
        "GITHUB_PERSONAL_ACCESS_TOKEN": "github_pat_xxxxx"
      }
    },
    "postgres": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-postgres", "postgresql://localhost/mydb"]
    },
    "brave-search": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-brave-search"],
      "env": {
        "BRAVE_API_KEY": "BSxxxxx"
      }
    },
    "custom-api": {
      "command": "node",
      "args": ["/path/to/your/custom-mcp-server/index.js"]
    }
  },
  "globalShortcut": "CommandOrControl+Shift+Space"
}
```

#### Key Patterns

✅ **Server Registry**: Each server has unique identifier
✅ **Process Isolation**: Each server runs in separate process
✅ **Environment Variables**: Sensitive data in `env` block
✅ **Flexible Commands**: Support `npx`, `node`, `python`, etc.
✅ **Hot Reload**: Restart app to pick up config changes

---

### VS Code / Cursor IDE Architecture

**Source**: Microsoft VS Code and Cursor IDE MCP integration

#### Configuration File Options

**Option 1: User-level (all workspaces)**
```
~/.vscode/mcp.json
```

**Option 2: Project-level (shared with team)**
```
.vscode/mcp.json
```

#### Configuration Format

```json
{
  "mcpServers": {
    "omni-api": {
      "type": "stdio",
      "command": "node",
      "args": ["dist/index.js"],
      "cwd": "/Users/me/code/omni-api-mcp",
      "env": {
        "NODE_ENV": "production"
      }
    },
    "codebase": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "${workspaceFolder}"]
    },
    "remote-api": {
      "type": "sse",
      "url": "https://internal-mcp.company.com/api",
      "headers": {
        "Authorization": "Bearer ${env:MCP_API_TOKEN}"
      }
    }
  }
}
```

#### Transport Types Supported

1. **stdio** (Standard Input/Output) - Local processes
2. **sse** (Server-Sent Events) - Remote HTTP connections
3. **http** (Streamable HTTP) - REST-like connections

#### Key Patterns

✅ **Workspace Variables**: Use `${workspaceFolder}`, `${env:VAR}`
✅ **Multiple Transports**: Mix local and remote servers
✅ **Tool Limit**: Be aware of 40-tool limit in Cursor
✅ **Selective Loading**: Enable/disable servers per project

---

### Our Recommended Multi-MCP Architecture

Based on industry patterns, here's the recommended architecture:

```typescript
// config/mcp-config.ts
export interface MCPServerConfig {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  transport: 'stdio' | 'sse' | 'http';

  // For stdio transport
  command?: string;
  args?: string[];
  cwd?: string;
  env?: Record<string, string>;

  // For sse/http transport
  url?: string;
  headers?: Record<string, string>;

  // Metadata
  icon?: string;
  category?: 'api' | 'filesystem' | 'database' | 'search' | 'custom';
  tags?: string[];
}

export const DEFAULT_MCP_SERVERS: MCPServerConfig[] = [
  {
    id: 'omni-api',
    name: 'Omni-API MCP',
    description: 'Access 30+ APIs (DataDog, GitHub, ServiceNow, etc.)',
    enabled: true,
    transport: 'stdio',
    command: 'node',
    args: ['dist/index.js'],
    cwd: '../omni-api-mcp', // Relative to app
    env: {
      NODE_ENV: 'production'
    },
    icon: '🌐',
    category: 'api',
    tags: ['datadog', 'github', 'servicenow', 'api']
  },
  {
    id: 'filesystem',
    name: 'Filesystem',
    description: 'Read and search local files',
    enabled: false,
    transport: 'stdio',
    command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-filesystem', process.env.HOME + '/Documents'],
    icon: '📁',
    category: 'filesystem',
    tags: ['files', 'local']
  },
  {
    id: 'github-official',
    name: 'GitHub (Official)',
    description: "GitHub's official MCP server",
    enabled: false,
    transport: 'stdio',
    command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-github'],
    env: {
      GITHUB_PERSONAL_ACCESS_TOKEN: process.env.GITHUB_PAT || ''
    },
    icon: '🐙',
    category: 'api',
    tags: ['github', 'git', 'repos']
  },
  {
    id: 'postgres',
    name: 'PostgreSQL',
    description: 'Query PostgreSQL databases',
    enabled: false,
    transport: 'stdio',
    command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-postgres', 'postgresql://localhost/postgres'],
    icon: '🐘',
    category: 'database',
    tags: ['postgres', 'sql', 'database']
  },
  {
    id: 'brave-search',
    name: 'Brave Search',
    description: 'Web search via Brave API',
    enabled: false,
    transport: 'stdio',
    command: 'npx',
    args: ['-y', '@modelcontextprotocol/server-brave-search'],
    env: {
      BRAVE_API_KEY: process.env.BRAVE_API_KEY || ''
    },
    icon: '🔍',
    category: 'search',
    tags: ['search', 'web']
  }
];
```

#### Multi-Server Manager

```typescript
// lib/mcp/multi-server-manager.ts
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { SSEClientTransport } from '@modelcontextprotocol/sdk/client/sse.js';
import { EventEmitter } from 'events';

export class MultiServerManager extends EventEmitter {
  private clients: Map<string, Client> = new Map();
  private configs: Map<string, MCPServerConfig> = new Map();
  private toolRegistry: Map<string, { serverId: string; tool: any }> = new Map();

  async addServer(config: MCPServerConfig): Promise<void> {
    if (!config.enabled) return;

    try {
      // Create transport based on type
      let transport;

      if (config.transport === 'stdio') {
        transport = new StdioClientTransport({
          command: config.command!,
          args: config.args || [],
          env: {
            ...process.env,
            ...config.env
          }
        });
      } else if (config.transport === 'sse') {
        transport = new SSEClientTransport(
          new URL(config.url!),
          config.headers
        );
      }

      // Create client
      const client = new Client({
        name: `omni-agent-${config.id}`,
        version: '1.0.0'
      }, {
        capabilities: {}
      });

      await client.connect(transport);

      // Register tools with server prefix
      const tools = await client.listTools();
      tools.tools.forEach(tool => {
        const prefixedName = `${config.id}__${tool.name}`;
        this.toolRegistry.set(prefixedName, {
          serverId: config.id,
          tool: { ...tool, originalName: tool.name }
        });
      });

      this.clients.set(config.id, client);
      this.configs.set(config.id, config);

      this.emit('server-added', {
        serverId: config.id,
        toolCount: tools.tools.length
      });

      console.log(`✅ MCP Server '${config.name}' connected (${tools.tools.length} tools)`);

    } catch (error) {
      this.emit('server-error', {
        serverId: config.id,
        error: error.message
      });

      console.error(`❌ Failed to connect to '${config.name}':`, error.message);
    }
  }

  async removeServer(serverId: string): Promise<void> {
    const client = this.clients.get(serverId);
    if (client) {
      await client.close();
      this.clients.delete(serverId);

      // Remove tools from registry
      for (const [toolName, { serverId: sid }] of this.toolRegistry.entries()) {
        if (sid === serverId) {
          this.toolRegistry.delete(toolName);
        }
      }

      this.emit('server-removed', { serverId });
    }
  }

  async callTool(toolName: string, args: any): Promise<any> {
    const toolInfo = this.toolRegistry.get(toolName);

    if (!toolInfo) {
      throw new Error(`Tool '${toolName}' not found in any connected server`);
    }

    const client = this.clients.get(toolInfo.serverId);
    if (!client) {
      throw new Error(`Server '${toolInfo.serverId}' not connected`);
    }

    // Call with original tool name (without prefix)
    return await client.callTool({
      name: toolInfo.tool.originalName,
      arguments: args
    });
  }

  listAllTools(): Array<{ name: string; serverId: string; serverName: string; description: string }> {
    const tools: any[] = [];

    for (const [prefixedName, { serverId, tool }] of this.toolRegistry.entries()) {
      const config = this.configs.get(serverId);
      tools.push({
        name: prefixedName,
        serverId,
        serverName: config?.name || serverId,
        description: tool.description,
        category: config?.category
      });
    }

    return tools;
  }

  getServerStatus(): Array<{ id: string; name: string; connected: boolean; toolCount: number }> {
    return Array.from(this.configs.values()).map(config => ({
      id: config.id,
      name: config.name,
      connected: this.clients.has(config.id),
      toolCount: Array.from(this.toolRegistry.values())
        .filter(t => t.serverId === config.id).length
    }));
  }

  async initialize(configs: MCPServerConfig[]): Promise<void> {
    for (const config of configs) {
      await this.addServer(config);
    }
  }

  async shutdown(): Promise<void> {
    for (const [serverId, client] of this.clients.entries()) {
      await client.close();
    }
    this.clients.clear();
    this.toolRegistry.clear();
    this.configs.clear();
  }
}
```

#### Usage in Electron Main Process

```typescript
// electron/main.ts
import { app, BrowserWindow, ipcMain } from 'electron';
import { MultiServerManager } from '../lib/mcp/multi-server-manager';
import { DEFAULT_MCP_SERVERS } from '../config/mcp-config';

let mcpManager: MultiServerManager;

app.whenReady().then(async () => {
  // Initialize MCP servers
  mcpManager = new MultiServerManager();

  mcpManager.on('server-added', ({ serverId, toolCount }) => {
    console.log(`📦 Server '${serverId}' loaded with ${toolCount} tools`);
    mainWindow?.webContents.send('mcp:server-status-changed');
  });

  mcpManager.on('server-error', ({ serverId, error }) => {
    console.error(`❌ Server '${serverId}' error:`, error);
    mainWindow?.webContents.send('mcp:server-error', { serverId, error });
  });

  await mcpManager.initialize(DEFAULT_MCP_SERVERS);

  await createWindow();
});

// IPC Handlers

ipcMain.handle('mcp:list-servers', async () => {
  return mcpManager.getServerStatus();
});

ipcMain.handle('mcp:list-tools', async () => {
  return mcpManager.listAllTools();
});

ipcMain.handle('mcp:enable-server', async (event, serverId: string) => {
  const config = DEFAULT_MCP_SERVERS.find(s => s.id === serverId);
  if (config) {
    config.enabled = true;
    await mcpManager.addServer(config);
  }
});

ipcMain.handle('mcp:disable-server', async (event, serverId: string) => {
  await mcpManager.removeServer(serverId);
});

app.on('quit', async () => {
  await mcpManager.shutdown();
});
```

---

## 3. Production Electron App Examples

### Slack Desktop

**Technology**: Electron, React, TypeScript
**Architecture**: Hybrid (local + remote assets)
**Key Insights**:

- Multi-process model (each team = separate process)
- WebView isolation for untrusted content
- Migrated from CoffeeScript → React → TypeScript
- Uses modern ES6 + async/await patterns
- Incremental TypeScript migration strategy

**Lessons for Us**:
- Start with TypeScript from day one
- Use WebView for untrusted content (LLM responses)
- Separate processes for isolation
- Plan for incremental updates

### VS Code

**Technology**: Electron, TypeScript, Monaco Editor
**Architecture**: Extension host + renderer separation
**Key Insights**:

- Extensive use of IPC for performance
- Extension sandboxing for security
- Built-in MCP support (2024)
- Multi-folder workspace support
- Plugin architecture

**Lessons for Us**:
- Modular plugin architecture for agents
- Sandboxing for safety
- IPC optimization critical
- Settings sync across machines

### Discord

**Technology**: Electron, React
**Architecture**: Voice/video + chat in separate processes
**Key Insights**:

- Real-time streaming optimization
- Custom WebRTC implementation
- Overlay system (game integration)

**Lessons for Us**:
- Real-time streaming for LLM responses
- Performance-critical paths need optimization

---

## 4. Recommended Tech Stack (Final)

Based on all research, here's the **proven, production-ready stack**:

### Core Framework
```
✅ Electron 28+          (Desktop framework - proven by Slack, VS Code, Discord)
✅ electron-vite         (Build tool - fast, modern)
✅ React 18              (UI framework - proven, mature)
✅ TypeScript            (Type safety - industry standard)
```

### State & Data
```
✅ Zustand               (Lightweight state - simpler than Redux)
✅ TanStack Query        (Server state, caching, reactive)
✅ RxJS                  (Reactive streams for LLM responses)
```

### UI & Styling
```
✅ TailwindCSS           (Utility-first styling)
✅ shadcn/ui             (Pre-built components - Radix UI based)
✅ Framer Motion         (Animations)
✅ React Markdown        (Render LLM responses)
```

### MCP Integration
```
✅ @modelcontextprotocol/sdk    (Official SDK from Anthropic)
✅ Multi-server manager          (Custom, based on Claude Desktop patterns)
```

### LLM Providers
```
✅ @anthropic-ai/sdk     (Claude - Anthropic official)
✅ openai                (GPT - Azure OpenAI compatible)
✅ @aws-sdk/client-bedrock-runtime  (AWS Bedrock)
✅ @google-cloud/vertexai (GCP Vertex AI)
```

### Build & Distribution
```
✅ Electron Builder      (Packaging, code signing, auto-update)
✅ Vite                  (Dev server, HMR, production builds)
```

### Testing (Optional for MVP)
```
✅ Vitest                (Unit tests - Vite native)
✅ Playwright            (E2E tests)
```

---

## 5. Project Setup (Step-by-step)

### Step 1: Bootstrap with electron-vite

```bash
# Create project
npm create @quick-start/electron@latest omni-agent

# Select options:
# - Framework: react
# - TypeScript: yes
# - Linter: yes
# - Prettier: yes

cd omni-agent
```

### Step 2: Install Core Dependencies

```bash
# MCP SDK
npm install @modelcontextprotocol/sdk

# LLM Providers
npm install @anthropic-ai/sdk openai @aws-sdk/client-bedrock-runtime

# State Management
npm install zustand @tanstack/react-query

# Reactive Streams
npm install rxjs

# UI Components
npm install @radix-ui/react-dialog @radix-ui/react-dropdown-menu \
  @radix-ui/react-select @radix-ui/react-tabs

# Markdown Rendering
npm install react-markdown remark-gfm

# Utilities
npm install axios date-fns clsx tailwind-merge
```

### Step 3: Install Dev Dependencies

```bash
npm install -D \
  @types/react @types/react-dom \
  tailwindcss postcss autoprefixer \
  @tailwindcss/typography
```

### Step 4: Setup TailwindCSS

```bash
npx tailwindcss init -p
```

```javascript
// tailwind.config.js
export default {
  content: [
    "./src/renderer/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {},
  },
  plugins: [
    require('@tailwindcss/typography'),
  ],
}
```

### Step 5: Add shadcn/ui Components

```bash
npx shadcn-ui@latest init

# Add components as needed:
npx shadcn-ui@latest add button
npx shadcn-ui@latest add dialog
npx shadcn-ui@latest add select
npx shadcn-ui@latest add tabs
npx shadcn-ui@latest add card
npx shadcn-ui@latest add badge
```

### Step 6: Project Structure

```
omni-agent/
├── src/
│   ├── main/                    # Electron main process
│   │   ├── index.ts             # Entry point
│   │   └── ipc-handlers.ts      # IPC handlers
│   ├── preload/                 # Preload scripts
│   │   └── index.ts             # Context bridge
│   ├── renderer/                # React app
│   │   ├── src/
│   │   │   ├── components/      # UI components
│   │   │   │   ├── AgentSelector.tsx
│   │   │   │   ├── ChatInterface.tsx
│   │   │   │   ├── SettingsPanel.tsx
│   │   │   │   └── MCPServerManager.tsx
│   │   │   ├── store/           # Zustand stores
│   │   │   │   ├── agent-store.ts
│   │   │   │   └── mcp-store.ts
│   │   │   ├── App.tsx
│   │   │   └── main.tsx
│   │   └── index.html
│   └── lib/                     # Shared libraries
│       ├── mcp/
│       │   └── multi-server-manager.ts
│       ├── llm/
│       │   └── universal-client.ts
│       ├── auth/
│       │   └── oauth2-manager.ts
│       └── agents/
│           └── orchestrator.ts
├── config/
│   ├── mcp-config.ts            # MCP server configurations
│   └── llm-providers.ts         # LLM provider configs
├── electron.vite.config.ts
├── package.json
└── tsconfig.json
```

### Step 7: Configuration Files

**electron.vite.config.ts**
```typescript
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        external: ['@modelcontextprotocol/sdk']
      }
    }
  },
  preload: {
    plugins: [externalizeDepsPlugin()]
  },
  renderer: {
    resolve: {
      alias: {
        '@': resolve('src/renderer/src')
      }
    },
    plugins: [react()]
  }
})
```

**package.json** (key sections)
```json
{
  "name": "omni-agent",
  "version": "1.0.0",
  "description": "Local AI Agent for Enterprise APIs",
  "main": "./out/main/index.js",
  "author": "Your Org",
  "scripts": {
    "dev": "electron-vite dev",
    "build": "electron-vite build",
    "preview": "electron-vite preview",
    "build:mac": "npm run build && electron-builder --mac",
    "build:win": "npm run build && electron-builder --win",
    "build:linux": "npm run build && electron-builder --linux"
  },
  "dependencies": {
    "@modelcontextprotocol/sdk": "^1.0.0",
    "@anthropic-ai/sdk": "^0.30.0",
    "openai": "^4.0.0",
    "zustand": "^4.5.0",
    "@tanstack/react-query": "^5.0.0",
    "rxjs": "^7.8.1",
    "react-markdown": "^9.0.0"
  },
  "devDependencies": {
    "electron": "^28.0.0",
    "electron-builder": "^24.0.0",
    "electron-vite": "^2.0.0",
    "@vitejs/plugin-react": "^4.2.0",
    "vite": "^5.0.0",
    "typescript": "^5.3.0"
  }
}
```

---

## 6. UI Component Library (shadcn/ui)

### Why shadcn/ui?

✅ **Copy-paste, not npm install**: You own the code
✅ **Built on Radix UI**: Accessible, production-ready primitives
✅ **TailwindCSS**: Consistent with our stack
✅ **TypeScript**: Full type safety
✅ **Customizable**: Modify components as needed

### Key Components for Our App

```bash
# Core UI
npx shadcn-ui@latest add button
npx shadcn-ui@latest add card
npx shadcn-ui@latest add badge
npx shadcn-ui@latest add separator

# Forms & Inputs
npx shadcn-ui@latest add input
npx shadcn-ui@latest add select
npx shadcn-ui@latest add textarea
npx shadcn-ui@latest add switch

# Overlays
npx shadcn-ui@latest add dialog
npx shadcn-ui@latest add dropdown-menu
npx shadcn-ui@latest add tooltip

# Navigation
npx shadcn-ui@latest add tabs
npx shadcn-ui@latest add scroll-area

# Feedback
npx shadcn-ui@latest add toast
npx shadcn-ui@latest add progress
npx shadcn-ui@latest add skeleton
```

---

## 7. Settings & Configuration UI

### MCP Server Manager Component

```tsx
// src/renderer/src/components/MCPServerManager.tsx
import { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface MCPServer {
  id: string;
  name: string;
  description: string;
  connected: boolean;
  toolCount: number;
  category: string;
  icon: string;
}

export function MCPServerManager() {
  const [servers, setServers] = useState<MCPServer[]>([]);
  const [tools, setTools] = useState<any[]>([]);

  useEffect(() => {
    loadServers();
  }, []);

  const loadServers = async () => {
    const serverList = await window.electron.listMCPServers();
    setServers(serverList);
  };

  const handleToggle = async (serverId: string, enabled: boolean) => {
    if (enabled) {
      await window.electron.enableMCPServer(serverId);
    } else {
      await window.electron.disableMCPServer(serverId);
    }
    await loadServers();
  };

  const loadTools = async () => {
    const toolList = await window.electron.listMCPTools();
    setTools(toolList);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold mb-2">MCP Servers</h2>
        <p className="text-gray-400">
          Connect to multiple Model Context Protocol servers
        </p>
      </div>

      {/* Server List */}
      <div className="grid gap-4">
        {servers.map(server => (
          <Card key={server.id}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{server.icon}</span>
                  <div>
                    <CardTitle className="text-lg">{server.name}</CardTitle>
                    <p className="text-sm text-gray-400">{server.description}</p>
                  </div>
                </div>
                <Switch
                  checked={server.connected}
                  onCheckedChange={(checked) => handleToggle(server.id, checked)}
                />
              </div>
            </CardHeader>
            {server.connected && (
              <CardContent>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">
                    {server.toolCount} tools
                  </Badge>
                  <Badge variant="outline">
                    {server.category}
                  </Badge>
                </div>
              </CardContent>
            )}
          </Card>
        ))}
      </div>

      {/* Tools List */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xl font-semibold">Available Tools</h3>
          <Button variant="outline" onClick={loadTools}>
            Refresh
          </Button>
        </div>
        <div className="grid gap-2">
          {tools.map(tool => (
            <div
              key={tool.name}
              className="p-3 bg-gray-800 rounded-lg flex items-center justify-between"
            >
              <div>
                <div className="font-mono text-sm text-green-400">{tool.name}</div>
                <div className="text-xs text-gray-400">{tool.description}</div>
              </div>
              <Badge variant="secondary">{tool.serverName}</Badge>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
```

---

## 8. Key Takeaways

### ✅ Proven Standards

1. **Electron + React + TypeScript** - Industry standard (VS Code, Slack, Discord)
2. **electron-vite** - Modern, fast alternative to webpack
3. **MCP SDK** - Anthropic's official protocol (open-source, adopted by Microsoft, Google)
4. **Multi-server architecture** - Proven by Claude Desktop, VS Code, Cursor

### ✅ Not Reinventing the Wheel

- **Boilerplate**: electron-vite (established, maintained)
- **UI Components**: shadcn/ui (Radix UI + TailwindCSS)
- **MCP Integration**: Official SDK + patterns from Claude Desktop
- **Architecture**: Multi-process model from Slack/VS Code

### ✅ Enterprise Ready

- **OAuth2**: Industry standard auth
- **Multi-LLM**: Azure, AWS, GCP support
- **Configurable**: User settings, environment variables
- **Extensible**: Plugin architecture for new MCP servers

### ✅ Future Proof

- **Vite**: Industry moving from webpack to Vite
- **MCP**: Open protocol, growing ecosystem (600+ servers)
- **TypeScript**: Type safety, better tooling
- **Modern React**: Hooks, suspense, concurrent features

---

## Next Steps

1. **Bootstrap Project**
   ```bash
   npm create @quick-start/electron@latest omni-agent
   ```

2. **Install Dependencies** (see Step 2 above)

3. **Copy Core Libraries** from LOCAL_STANDALONE_AGENT_MVP.md:
   - `lib/mcp/multi-server-manager.ts`
   - `lib/llm/universal-client.ts`
   - `lib/auth/oauth2-manager.ts`
   - `lib/agents/orchestrator.ts`

4. **Configure MCP Servers** in `config/mcp-config.ts`

5. **Build UI Components** using shadcn/ui

6. **Test Locally**
   ```bash
   npm run dev
   ```

7. **Package for Distribution**
   ```bash
   npm run build:mac  # or :win, :linux
   ```

---

## References

- **electron-vite**: https://electron-vite.org/
- **electron-react-boilerplate**: https://github.com/electron-react-boilerplate/electron-react-boilerplate
- **MCP SDK**: https://github.com/modelcontextprotocol/sdk
- **shadcn/ui**: https://ui.shadcn.com/
- **Claude Desktop Config**: https://support.claude.com/en/articles/10949351
- **Slack Engineering Blog**: https://slack.engineering/building-hybrid-applications-with-electron/
