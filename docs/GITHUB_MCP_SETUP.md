# GitHub MCP Setup Guide

## Overview

The GitHub MCP server allows your agents to interact with GitHub repositories, issues, pull requests, and more directly from the Omni Agent application.

## Prerequisites

- GitHub account
- Personal Access Token (PAT) with appropriate scopes

## Setup Steps

### 1. Create GitHub Personal Access Token

1. Go to https://github.com/settings/tokens/new
2. Give it a descriptive name: "Omni Agent MCP"
3. Set expiration (recommended: 90 days or No expiration for dev)
4. **Select scopes based on your needs:**

   **For Read-Only Access:**
   - `repo` → `public_repo` (access public repositories)
   - `read:org` (read organization data)

   **For Full Access:**
   - `repo` (full repository access - public + private)
   - `read:org` (read organization data)
   - `write:org` (write organization data)
   - `gist` (create/read gists)
   - `workflow` (update GitHub Actions workflows)

5. Click "Generate token"
6. **Copy the token immediately** (you won't see it again!)

### 2. Add Token to Environment Variables

**Option A: Using .env file (Recommended)**

```bash
# 1. Copy the example file
cp .env.example .env

# 2. Edit .env and add your token
nano .env
# or use your preferred editor
code .env
```

Add this line to your `.env` file:

```env
GITHUB_PERSONAL_ACCESS_TOKEN=ghp_your_actual_token_here
```

**Option B: Using system environment**

```bash
# macOS/Linux - Add to ~/.bashrc or ~/.zshrc
export GITHUB_PERSONAL_ACCESS_TOKEN=ghp_your_actual_token_here

# Then restart terminal or run:
source ~/.bashrc  # or ~/.zshrc
```

### 3. Enable GitHub MCP in Omni Agent

**Method 1: Via UI (Easy)**

1. Launch Omni Agent: `npm run dev`
2. Open **Settings** → **MCP Servers** tab
3. Find **GitHub MCP** in the list
4. Toggle the switch to **ON**
5. Click **Test** to verify connection
6. You should see: "Connection successful! Found X tools"

**Method 2: Via Configuration (Advanced)**

Edit `config/mcp-config.ts`:

```typescript
{
  id: 'github',
  name: 'GitHub MCP',
  enabled: true,  // ← Change this from false to true
  // ... rest of config
}
```

Then restart the app.

### 4. Verify Setup

**Check in Settings:**
- Navigate to Settings → MCP Servers
- GitHub MCP should show "Connected" badge
- Tool count should be > 0 (typically 15-20 tools)

**Test with an Agent:**

1. Go to Chat interface
2. Select any agent (e.g., "On-Call Engineer")
3. Try a command like:
   ```
   List my GitHub repositories
   ```
   or
   ```
   Show open issues in my org/repo-name repository
   ```

## Available GitHub MCP Tools

Once enabled, agents can use these tools:

- **Repositories:**
  - `create_repository` - Create new repos
  - `get_file_contents` - Read file contents
  - `push_files` - Push changes
  - `search_repositories` - Search GitHub
  - `create_or_update_file` - Create/update files
  - `list_commits` - View commit history

- **Issues:**
  - `create_issue` - Create new issues
  - `list_issues` - List repository issues
  - `update_issue` - Update existing issues
  - `add_issue_comment` - Comment on issues

- **Pull Requests:**
  - `create_pull_request` - Create PRs
  - `list_pull_requests` - List PRs
  - `get_pull_request` - Get PR details
  - `merge_pull_request` - Merge PRs

- **Branches:**
  - `create_branch` - Create branches
  - `list_branches` - List branches

- **And more...**

## Troubleshooting

### "Authentication failed" or "Invalid token"

**Solution:**
1. Verify token is correctly set in `.env` file
2. Check token hasn't expired on GitHub
3. Ensure token has required scopes
4. Restart the app after adding token

### "Server connection failed"

**Solution:**
1. Check internet connection
2. Verify `npx` is installed: `npx --version`
3. Manually test the server:
   ```bash
   GITHUB_PERSONAL_ACCESS_TOKEN=your_token npx -y @modelcontextprotocol/server-github
   ```
4. Check app logs in terminal

### "No tools available" (0 tools)

**Solution:**
1. Server might not have started correctly
2. Check console logs for errors
3. Try disabling and re-enabling in Settings
4. Click "Refresh Servers" button

### Token scopes insufficient

**Error:** "Resource not accessible by personal access token"

**Solution:**
1. Go back to https://github.com/settings/tokens
2. Edit your token
3. Add missing scopes (usually `repo` or `write:org`)
4. Restart Omni Agent

## Security Best Practices

1. **Never commit `.env` file** - it's in `.gitignore` for a reason
2. **Use minimal scopes** - only grant what you need
3. **Rotate tokens regularly** - set 90-day expiration
4. **Use organization tokens** - for enterprise deployments
5. **Revoke unused tokens** - at https://github.com/settings/tokens

## Example Use Cases

### 1. On-Call Engineer Agent

```
"Check if there are any critical issues in our main repository and summarize them"
```

The agent will:
- Use `list_issues` to fetch issues
- Filter by labels (e.g., "critical", "bug")
- Summarize findings

### 2. Data Analyst Agent

```
"Analyze commit frequency in our repo over the last month"
```

The agent will:
- Use `list_commits` to fetch commit history
- Analyze temporal patterns
- Generate insights

### 3. Incident Responder Agent

```
"Create a high-priority issue for the production outage with details from DataDog"
```

The agent will:
- Query DataDog via omni-api MCP
- Create GitHub issue with `create_issue`
- Link relevant data

## Multi-MCP Architecture

Your Omni Agent supports **multiple MCP servers simultaneously**:

```
Omni Agent
├── omni-api MCP (enabled) ──► 30+ APIs (DataDog, Jira, etc.)
├── GitHub MCP (optional) ───► GitHub integration
└── Filesystem MCP (optional) ► Local file access
```

All servers work together! Agents can:
- Query DataDog for metrics
- Create GitHub issues for incidents
- Read local config files
- **All in a single conversation!**

## Further Reading

- [Official MCP GitHub Server](https://github.com/modelcontextprotocol/servers/tree/main/src/github)
- [GitHub Personal Access Tokens](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens)
- [Omni Agent Architecture](../CLAUDE.md)
