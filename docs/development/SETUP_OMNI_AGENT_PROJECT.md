# Setup Guide: omni-agent Project (Desktop Application)

## Overview

This guide shows how to set up the **omni-agent** desktop application project as a separate, independent project with the same bulletproof Claude Code development strategy.

**Key Point**: omni-agent will be a **completely separate project** with its own:
- ✅ CLAUDE.md (auto-loaded context)
- ✅ .claude-code/ (checkpoints, sessions, progress)
- ✅ Git repository
- ✅ VS Code session

Both projects can be developed **in parallel** with separate Claude Code sessions.

---

## Project Structure (Final)

```
~/code/
├── omni-api-mcp/              # MCP Server (current repo)
│   ├── CLAUDE.md              # MCP server context
│   ├── .claude-code/          # MCP server development tracking
│   ├── src/
│   ├── docs/                  # Shared design docs
│   └── package.json
│
└── omni-agent/                # Desktop App (new repo)
    ├── CLAUDE.md              # Desktop app context
    ├── .claude-code/          # Desktop app development tracking
    ├── docs/                  # Symlink to ../omni-api-mcp/docs
    ├── src/
    │   ├── main/              # Electron main process
    │   ├── preload/           # Preload scripts
    │   ├── renderer/          # React app
    │   └── lib/               # Shared libraries
    ├── config/
    └── package.json
```

---

## Step-by-Step Setup

### Step 1: Create omni-agent Project

```bash
# From home/code directory
cd ~/code

# Bootstrap with electron-vite (recommended from research)
npm create @quick-start/electron@latest omni-agent

# Select options when prompted:
# - Framework: react
# - TypeScript: yes
# - Linter: yes
# - Prettier: yes

cd omni-agent
```

**What this creates**:
- Electron + React + Vite boilerplate
- TypeScript configured
- ESLint + Prettier configured
- Basic project structure

---

### Step 2: Install Additional Dependencies

```bash
# MCP SDK
npm install @modelcontextprotocol/sdk

# LLM Providers
npm install @anthropic-ai/sdk openai @aws-sdk/client-bedrock-runtime

# State Management
npm install zustand @tanstack/react-query

# Reactive Streams
npm install rxjs

# UI Components (will use shadcn/ui CLI later)
npm install @radix-ui/react-dialog @radix-ui/react-dropdown-menu \
  @radix-ui/react-select @radix-ui/react-tabs @radix-ui/react-switch

# Markdown Rendering
npm install react-markdown remark-gfm

# Utilities
npm install axios date-fns clsx tailwind-merge

# Dev Dependencies
npm install -D @types/react @types/react-dom \
  tailwindcss postcss autoprefixer @tailwindcss/typography \
  better-sqlite3 @types/better-sqlite3
```

---

### Step 3: Setup TailwindCSS

```bash
npx tailwindcss init -p
```

**Edit `tailwind.config.js`**:
```javascript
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

---

### Step 4: Setup shadcn/ui Components

```bash
npx shadcn-ui@latest init

# Configure:
# - Style: Default
# - Base color: Slate
# - CSS variables: yes

# Add initial components
npx shadcn-ui@latest add button
npx shadcn-ui@latest add card
npx shadcn-ui@latest add dialog
npx shadcn-ui@latest add select
npx shadcn-ui@latest add tabs
npx shadcn-ui@latest add switch
npx shadcn-ui@latest add badge
npx shadcn-ui@latest add input
npx shadcn-ui@latest add textarea
npx shadcn-ui@latest add toast
npx shadcn-ui@latest add scroll-area
```

---

### Step 5: Create Symlink to Design Docs

```bash
# From omni-agent directory
ln -s ../omni-api-mcp/docs docs

# Verify symlink
ls -la docs
# Should show: docs -> ../omni-api-mcp/docs
```

**Why**: Both projects share the same design documents. No duplication.

---

### Step 6: Initialize Git Repository

```bash
git init
git add .
git commit -m "chore: initial omni-agent project setup

- Bootstrap with electron-vite + React + TypeScript
- Install core dependencies (MCP SDK, LLM providers, UI libs)
- Setup TailwindCSS and shadcn/ui
- Symlink to omni-api-mcp design docs

📋 Based on: docs/PROVEN_TECH_STACK_RESEARCH.md"
```

---

### Step 7: Create CLAUDE.md (Auto-loaded Context)

**Create**: `~/code/omni-agent/CLAUDE.md`

(Full content provided in the next artifact)

---

### Step 8: Create .claude-code/ Infrastructure

```bash
mkdir -p .claude-code/{sessions,checkpoints,decisions}
```

**Create checkpoint files** (provided in artifacts below)

---

### Step 9: Open in Separate VS Code Window

```bash
# From omni-agent directory
code .
```

**Important**: This opens a **new VS Code window** separate from omni-api-mcp.

---

## Parallel Development Setup

### Two VS Code Windows, Two Claude Code Sessions

```
Terminal 1:                     Terminal 2:
cd ~/code/omni-api-mcp         cd ~/code/omni-agent
code .                         code .

VS Code Window 1:              VS Code Window 2:
Working on:                    Working on:
- Response Size Manager        - Electron Setup
- Pattern Learning            - MCP Client
- API Helpers                 - UI Components

Claude Code Session 1          Claude Code Session 2
Reads: omni-api-mcp/CLAUDE.md Reads: omni-agent/CLAUDE.md
```

**They work independently!** No conflicts.

---

## How the Projects Connect

### During Development

```
omni-agent (dev mode)
  └── spawns subprocess
      └── points to: ../omni-api-mcp/dist/index.js
```

**In `omni-agent/electron/main.ts`**:
```typescript
const mcpServerPath = path.resolve(__dirname, '../../omni-api-mcp/dist/index.js');

const transport = new StdioClientTransport({
  command: 'node',
  args: [mcpServerPath],
  env: process.env
});
```

### In Production

```
omni-agent (packaged)
  └── includes omni-api-mcp in node_modules
      └── @yourorg/omni-api-mcp
```

---

## Verification Steps

After setup, verify everything works:

```bash
# 1. Dependencies installed
npm install

# 2. Project builds
npm run build

# 3. TypeScript compiles
npm run type-check

# 4. Linter passes
npm run lint

# 5. Dev mode starts
npm run dev
# Should open Electron window with React app
```

---

## Development Workflow (Same as omni-api-mcp)

### Start First Feature

```bash
# Create feature branch
git checkout -b feature/electron-mcp-client

# Start Claude Code and prompt:
```

**Prompt**:
```
I'm starting Phase 2, Workstream 2A - Electron Setup & MCP Client.

Context:
- CLAUDE.md at root (you'll read automatically)
- Checkpoint: .claude-code/checkpoints/checkpoint-2a.md

Task: Set up Electron main process and connect to omni-api-mcp via MCP.

Workflow:
1. EXPLORE - Read checkpoint and design docs
2. PLAN - Create implementation plan (use TodoWrite)
3. CODE - Implement with TDD where applicable
4. COMMIT - Frequent commits with checkpoint references

Please start by reading the checkpoint and creating a plan.
```

---

## Parallel Workstreams (omni-agent)

### Phase 2 Workstreams (Can Work in Parallel)

**Workstream 2A: Electron Setup & MCP Client**
- Electron main process
- Multi-server MCP manager
- IPC handlers
- Basic UI scaffold

**Workstream 2B: LLM Integration & Auth**
- Universal LLM client
- OAuth2 manager
- Provider configurations
- Token refresh

**Workstream 2C: UI Components**
- Agent selector
- Chat interface
- Settings panel
- MCP server manager UI

**All 3 can use git worktrees for parallel development!**

```bash
# Main directory - Workstream 2A
cd ~/code/omni-agent
git checkout -b feature/electron-mcp-client

# Parallel workstream 2B
git worktree add ../omni-agent-2b feature/llm-integration

# Parallel workstream 2C
git worktree add ../omni-agent-2c feature/ui-components

# Open 3 VS Code windows, each with Claude Code
```

---

## Coordinating Both Projects

### Scenario: Working on Both Projects Simultaneously

**Morning Session**:
- VS Code Window 1: `omni-api-mcp` - Implement Response Size Manager
- VS Code Window 2: `omni-agent` - Set up Electron + MCP client

**Afternoon Session**:
- VS Code Window 1: `omni-api-mcp` - Implement Pattern Learning
- VS Code Window 2: `omni-agent` - Build UI components

**No conflicts! Completely independent.**

### When One Project Depends on Another

**Example**: Testing omni-agent with omni-api-mcp

```bash
# Terminal 1: Build omni-api-mcp
cd ~/code/omni-api-mcp
npm run build

# Terminal 2: Run omni-agent (connects to omni-api-mcp)
cd ~/code/omni-agent
npm run dev
# Electron app spawns omni-api-mcp as subprocess
```

---

## Project-Specific Context

### omni-api-mcp (MCP Server)
**Focus**: Backend API orchestration
**Tech**: Node.js, TypeScript, MCP SDK, SQLite
**Output**: MCP server (stdio transport)

### omni-agent (Desktop App)
**Focus**: User interface and agent orchestration
**Tech**: Electron, React, TypeScript, MCP Client
**Output**: Desktop application (.dmg, .exe, .AppImage)

**Relationship**: omni-agent is a **client** of omni-api-mcp

---

## FAQ

### Q: Can I develop omni-agent before omni-api-mcp is complete?

**A**: Yes! You can:
1. Use mock MCP server for UI development
2. Connect to omni-api-mcp as it's being built
3. Test with official MCP servers (filesystem, github)

### Q: Do I need two separate Claude Code subscriptions?

**A**: No, you just open two VS Code windows. Same Claude Code instance works across both.

### Q: Will context get mixed up between projects?

**A**: No, each project has its own CLAUDE.md that Claude Code reads automatically. Context is isolated.

### Q: Can I copy checkpoints between projects?

**A**: The checkpoint system is project-specific, but the **design documents are shared** (via symlink), so both projects reference the same architecture.

---

## Next Steps

1. **Complete Step 1-9 above** to set up omni-agent
2. **Create CLAUDE.md** (see next artifact)
3. **Create checkpoints** for Phase 2 workstreams
4. **Open in VS Code**
5. **Start Claude Code session**

All the infrastructure will be created in the next artifacts!

---

## Ready to Create omni-agent?

If you're ready, I can:
1. Generate the complete `omni-agent/CLAUDE.md`
2. Generate checkpoint files for Phase 2 workstreams
3. Create the progress tracking infrastructure
4. Provide the exact commands to bootstrap the project

Just say the word! 🚀
