# Symlink Workflow Guide: Shared Documentation

**Purpose**: Explains how the symlinked `docs/` folder works between omni-api-mcp and omni-agent, and how to properly work with it using git and Claude Code.

---

## Table of Contents

1. [Overview](#overview)
2. [How It Works](#how-it-works)
3. [Git Behavior with Symlinks](#git-behavior-with-symlinks)
4. [Claude Code Behavior](#claude-code-behavior)
5. [Correct Workflow](#correct-workflow)
6. [Common Scenarios](#common-scenarios)
7. [Troubleshooting](#troubleshooting)
8. [Helper Scripts](#helper-scripts)

---

## Overview

### Current Setup

```
~/code/
├── omni-api-mcp/              # Source of truth for docs
│   ├── docs/                  # ← REAL directory
│   │   ├── INDEX.md
│   │   ├── architecture/
│   │   ├── development/
│   │   ├── features/
│   │   └── examples/
│   └── .git/                  # Tracks docs/ changes
│
└── omni-agent/                # Desktop app
    ├── docs/                  # ← SYMLINK → ../omni-api-mcp/docs
    └── .git/                  # Only tracks the symlink, not content
```

### Why Use a Symlink?

**Benefits:**
- ✅ Single source of truth for shared documentation
- ✅ Architecture docs accessible from both projects
- ✅ Development guides visible in both repos
- ✅ No duplication or sync issues
- ✅ Updates in one place appear in both

**Challenges:**
- ⚠️ Git tracks symlink differently than real files
- ⚠️ Changes must be committed from correct repository
- ⚠️ Claude Code follows symlinks but git doesn't
- ⚠️ Easy to make mistakes if workflow isn't clear

---

## How It Works

### Symlink Creation

In omni-agent, the `docs/` is created as:
```bash
cd ~/code/omni-agent
ln -s ../omni-api-mcp/docs docs
```

This creates a symbolic link that points to the real directory in omni-api-mcp.

### What Git Stores

**In omni-api-mcp** (`ls -la docs/`):
```
drwxr-xr-x  docs/              # Real directory
  ├── INDEX.md                  # Real file
  ├── architecture/             # Real directory
  └── ...
```
Git tracks: **All files and their content**

**In omni-agent** (`ls -la docs/`):
```
lrwxr-xr-x  docs -> ../omni-api-mcp/docs    # Symlink
```
Git tracks: **Only the symlink reference** (not the target files)

### Verification

```bash
# From omni-agent
cd ~/code/omni-agent

# Check if it's a symlink
file docs
# Output: docs: symbolic link to ../omni-api-mcp/docs

# See where it points
readlink docs
# Output: ../omni-api-mcp/docs

# See what git tracks
git ls-files docs
# Output: docs
# (Just the symlink, not the files inside)

# Read a file (follows symlink)
cat docs/INDEX.md
# (Reads ../omni-api-mcp/docs/INDEX.md)
```

---

## Git Behavior with Symlinks

### Key Principles

1. **Git stores the symlink, not the target**
   - In omni-agent repo, git only knows "docs points to ../omni-api-mcp/docs"
   - Changes to files inside don't show up in `git status` in omni-agent

2. **Target files belong to their own repo**
   - Files in `omni-api-mcp/docs/` are tracked by omni-api-mcp git
   - Even when accessed via symlink from omni-agent

3. **Symlink changes are rare**
   - Only if you delete and recreate the symlink
   - Or change where it points

### Example: Editing a File

**Scenario**: You're in omni-agent and edit `docs/INDEX.md`

```bash
cd ~/code/omni-agent

# Edit the file
nano docs/INDEX.md
# (Actually edits ../omni-api-mcp/docs/INDEX.md)

# Check git status in omni-agent
git status
# Output: nothing to commit, working tree clean
# ❌ Git doesn't see the change!

# Check git status in omni-api-mcp
cd ~/code/omni-api-mcp
git status
# Output: modified: docs/INDEX.md
# ✅ Git sees the change here!
```

**Key Takeaway**: Changes must be committed from omni-api-mcp.

---

## Claude Code Behavior

### How Claude Code Sees Symlinks

Claude Code uses file system operations, so it **follows symlinks transparently**.

```
User in omni-agent session:
"Read docs/INDEX.md"

Claude Code:
1. Sees docs/ in omni-agent
2. Follows symlink to ../omni-api-mcp/docs/
3. Reads omni-api-mcp/docs/INDEX.md
4. Returns content to user

User sees: Content of INDEX.md
Claude thinks: I read docs/INDEX.md
Reality: Read from omni-api-mcp
```

### Implications

**✅ Reading Files:**
- Claude Code can read docs from either project
- No difference in behavior
- Works seamlessly

**⚠️ Editing Files:**
- Claude Code edits the real file in omni-api-mcp
- Changes appear in omni-api-mcp's git status
- **But Claude Code is running in omni-agent context!**
- Git operations in omni-agent won't commit the changes

**❌ Git Operations:**
- If Claude Code runs `git add docs/INDEX.md` in omni-agent, it does nothing
- Changes must be committed from omni-api-mcp

### The Confusion Problem

**Scenario**: User in omni-agent asks Claude Code to update docs

```
User in omni-agent VS Code:
"Update docs/INDEX.md to add new feature"

Claude Code:
1. ✅ Reads docs/INDEX.md (follows symlink)
2. ✅ Edits the file (actually edits omni-api-mcp/docs/INDEX.md)
3. ❌ Runs git add docs/INDEX.md (in omni-agent - does nothing)
4. ❌ Runs git commit (in omni-agent - commits nothing)
5. ❌ Reports "committed successfully"

Result: Changes are NOT committed!
```

---

## Correct Workflow

### Rule #1: All Doc Changes Committed from omni-api-mcp

**Simple Rule**:
```
Documentation changes → Commit from omni-api-mcp
```

### Recommended Workflows

#### Option A: Work in omni-api-mcp (Simplest)

**When editing documentation:**

```bash
# Always work in omni-api-mcp for doc changes
cd ~/code/omni-api-mcp

# Edit docs
code docs/INDEX.md

# Claude Code session in omni-api-mcp
# Changes are committed correctly
```

**Pros:**
- ✅ No confusion
- ✅ Git works normally
- ✅ Claude Code commits work correctly

**Cons:**
- ❌ Have to switch projects for doc edits

#### Option B: Edit in omni-agent, Commit from omni-api-mcp

**When editing documentation from omni-agent:**

```bash
# 1. Edit in omni-agent (via symlink)
cd ~/code/omni-agent
code docs/INDEX.md

# 2. Commit from omni-api-mcp
cd ~/code/omni-api-mcp
git add docs/INDEX.md
git commit -m "docs: update INDEX.md"
```

**Pros:**
- ✅ Can edit from either project
- ✅ Manual control over commits

**Cons:**
- ❌ Have to remember to commit from different directory
- ❌ Claude Code auto-commits won't work correctly

#### Option C: Use Helper Script (Recommended)

**Use provided helper script (see below)**:

```bash
# From omni-agent, after editing docs
~/code/omni-api-mcp/scripts/commit-shared-docs.sh "docs: update INDEX.md"
```

**Pros:**
- ✅ Edit from anywhere
- ✅ Automated correct commit location
- ✅ Less error-prone

---

## Common Scenarios

### Scenario 1: Reading Documentation (Any Project)

**✅ This works perfectly from both projects:**

```bash
# From omni-agent
cd ~/code/omni-agent
cat docs/INDEX.md              # ✅ Works
code docs/architecture/        # ✅ Works

# From omni-api-mcp
cd ~/code/omni-api-mcp
cat docs/INDEX.md              # ✅ Works
code docs/architecture/        # ✅ Works
```

**No issues**: Symlinks are transparent for reading.

### Scenario 2: Claude Code Editing Docs in omni-agent

**❌ This requires manual commit:**

```
User in omni-agent:
"Update docs/INDEX.md to add ARCHIVAL_GUIDE.md reference"

Claude Code (in omni-agent):
- Edits docs/INDEX.md ✅
- Tries to commit ❌ (wrong repo context)

User must manually commit from omni-api-mcp:
cd ~/code/omni-api-mcp
git add docs/INDEX.md
git commit -m "docs: add ARCHIVAL_GUIDE reference"
```

**Solution**: Tell Claude Code explicitly:

```
Update docs/INDEX.md but DON'T commit.
I'll commit from omni-api-mcp manually.
```

### Scenario 3: Claude Code Editing Docs in omni-api-mcp

**✅ This works perfectly:**

```
User in omni-api-mcp:
"Update docs/INDEX.md to add ARCHIVAL_GUIDE.md reference"

Claude Code (in omni-api-mcp):
- Edits docs/INDEX.md ✅
- Commits correctly ✅

Result: Changes committed in correct repo
```

**No issues**: Normal git workflow.

### Scenario 4: Creating New Documentation Files

**Rule**: Always create in omni-api-mcp.

```bash
# ✅ Correct
cd ~/code/omni-api-mcp
code docs/development/NEW_GUIDE.md
git add docs/development/NEW_GUIDE.md
git commit -m "docs: add new guide"

# ❌ Incorrect
cd ~/code/omni-agent
code docs/development/NEW_GUIDE.md
# (Creates file in omni-api-mcp via symlink)
git add docs/development/NEW_GUIDE.md
# (Does nothing - git in omni-agent doesn't track it)
```

### Scenario 5: Checking Git Status

**Always check from omni-api-mcp for doc changes:**

```bash
# After editing docs via symlink
cd ~/code/omni-api-mcp
git status
# Shows: modified: docs/INDEX.md ✅

cd ~/code/omni-agent
git status
# Shows: nothing to commit ❌
# (Doesn't see doc changes)
```

---

## Troubleshooting

### Problem: "I edited docs but git status shows nothing"

**Cause**: You're in omni-agent and checked git status there.

**Solution**:
```bash
cd ~/code/omni-api-mcp
git status
# You'll see the changes here
```

### Problem: "Claude Code committed docs but changes aren't in git"

**Cause**: Claude Code ran in omni-agent context and did fake commit.

**Solution**:
```bash
# Manually commit from omni-api-mcp
cd ~/code/omni-api-mcp
git add docs/
git commit -m "docs: [your change description]"
```

### Problem: "Symlink is broken after git clone"

**Cause**: Symlinks are relative and may break if directory structure changes.

**Solution**:
```bash
cd ~/code/omni-agent
rm docs
ln -s ../omni-api-mcp/docs docs
git add docs
git commit -m "fix: restore docs symlink"
```

### Problem: "I want to see docs changes in omni-agent git"

**Answer**: You can't. By design, omni-agent only tracks the symlink.

**Alternative**: Check omni-api-mcp git log for doc history:
```bash
cd ~/code/omni-api-mcp
git log -- docs/
```

### Problem: "Different docs in each project after git pull"

**Cause**: Symlink isn't updated, or omni-api-mcp is outdated.

**Solution**:
```bash
# Update omni-api-mcp first
cd ~/code/omni-api-mcp
git pull

# Then omni-agent will see updated docs automatically
cd ~/code/omni-agent
cat docs/INDEX.md  # Shows latest from omni-api-mcp
```

---

## Helper Scripts

### Script 1: commit-shared-docs.sh

**Purpose**: Commit doc changes from anywhere.

**Location**: `~/code/omni-api-mcp/scripts/commit-shared-docs.sh`

```bash
#!/bin/bash
# Commit documentation changes from omni-api-mcp repo
# Can be called from anywhere

# Usage: ./commit-shared-docs.sh "commit message"

OMNI_API_DIR="$HOME/code/omni-api-mcp"
COMMIT_MSG="${1:-docs: update shared documentation}"

if [ ! -d "$OMNI_API_DIR" ]; then
  echo "❌ Error: omni-api-mcp not found at $OMNI_API_DIR"
  exit 1
fi

cd "$OMNI_API_DIR"

# Check if there are doc changes
if ! git diff --quiet docs/ || ! git diff --cached --quiet docs/; then
  echo "📝 Committing documentation changes from omni-api-mcp..."
  git add docs/
  git status --short docs/

  git commit -m "$COMMIT_MSG

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude <noreply@anthropic.com>
"

  echo "✅ Documentation changes committed!"
  echo ""
  echo "Recent commits:"
  git log --oneline -3 -- docs/
else
  echo "ℹ️ No documentation changes to commit."
fi
```

**Usage**:
```bash
# From omni-agent (after editing docs via symlink)
cd ~/code/omni-agent
code docs/INDEX.md  # Make changes

~/code/omni-api-mcp/scripts/commit-shared-docs.sh "docs: update INDEX"

# Or from omni-api-mcp
cd ~/code/omni-api-mcp
code docs/INDEX.md  # Make changes

./scripts/commit-shared-docs.sh "docs: add new guide"
```

### Script 2: check-docs-status.sh

**Purpose**: Check doc change status from anywhere.

**Location**: `~/code/omni-api-mcp/scripts/check-docs-status.sh`

```bash
#!/bin/bash
# Check documentation change status

OMNI_API_DIR="$HOME/code/omni-api-mcp"

if [ ! -d "$OMNI_API_DIR" ]; then
  echo "❌ Error: omni-api-mcp not found at $OMNI_API_DIR"
  exit 1
fi

cd "$OMNI_API_DIR"

echo "📊 Documentation Status (from omni-api-mcp):"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Show status
git status --short docs/

if ! git diff --quiet docs/ || ! git diff --cached --quiet docs/; then
  echo ""
  echo "⚠️  You have uncommitted documentation changes!"
  echo "   Run: ~/code/omni-api-mcp/scripts/commit-shared-docs.sh"
else
  echo "✅ No uncommitted documentation changes."
fi

echo ""
echo "📜 Recent documentation commits:"
git log --oneline -5 -- docs/
```

**Usage**:
```bash
# From anywhere
~/code/omni-api-mcp/scripts/check-docs-status.sh
```

### Installation

```bash
# Create scripts directory
mkdir -p ~/code/omni-api-mcp/scripts

# Create commit script
cat > ~/code/omni-api-mcp/scripts/commit-shared-docs.sh << 'EOF'
[paste script 1 above]
EOF

# Create status script
cat > ~/code/omni-api-mcp/scripts/check-docs-status.sh << 'EOF'
[paste script 2 above]
EOF

# Make executable
chmod +x ~/code/omni-api-mcp/scripts/*.sh

# Add to PATH (optional)
echo 'export PATH="$HOME/code/omni-api-mcp/scripts:$PATH"' >> ~/.zshrc
source ~/.zshrc
```

---

## Best Practices

### DO ✅

- ✅ Read docs from either project (symlink is transparent)
- ✅ Edit docs in omni-api-mcp when using Claude Code
- ✅ Use helper scripts to commit from omni-agent
- ✅ Check doc status from omni-api-mcp: `git status`
- ✅ Pull omni-api-mcp before omni-agent to get doc updates
- ✅ Tell Claude Code "don't commit" when editing docs in omni-agent

### DON'T ❌

- ❌ Let Claude Code auto-commit docs when in omni-agent
- ❌ Check doc git status in omni-agent (won't see changes)
- ❌ Create new docs in omni-agent without manual commit
- ❌ Expect `git add docs/` in omni-agent to track file changes
- ❌ Delete the symlink unless recreating it properly

### For Claude Code Sessions

**In omni-agent context:**
```
When editing documentation:
- Edit files normally (I'll follow symlinks)
- DO NOT commit doc changes
- Tell user to commit from omni-api-mcp manually or use helper script
```

**In omni-api-mcp context:**
```
When editing documentation:
- Edit and commit normally
- Standard git workflow applies
```

---

## Quick Reference

### Cheat Sheet

| Task | From omni-agent | From omni-api-mcp |
|------|----------------|-------------------|
| **Read docs** | ✅ `cat docs/INDEX.md` | ✅ `cat docs/INDEX.md` |
| **Edit docs** | ✅ `code docs/INDEX.md`<br>❌ Then commit here | ✅ `code docs/INDEX.md`<br>✅ Commit here |
| **Check status** | ❌ `git status` (won't show) | ✅ `git status` |
| **Commit changes** | ❌ Git won't track | ✅ Normal `git commit` |
| **Claude Code edit** | ⚠️ Tell it "don't commit" | ✅ Normal workflow |

### Command Quick Reference

```bash
# Check if docs is a symlink
file docs
readlink docs

# See what git tracks
git ls-files docs

# Check docs status (always from omni-api-mcp)
cd ~/code/omni-api-mcp && git status docs/

# Commit docs (always from omni-api-mcp)
cd ~/code/omni-api-mcp && git add docs/ && git commit

# Or use helper
~/code/omni-api-mcp/scripts/commit-shared-docs.sh "message"
```

---

## Summary

### Key Points

1. **docs/ is symlinked from omni-agent to omni-api-mcp**
   - Single source of truth in omni-api-mcp
   - omni-agent git only tracks the symlink, not files

2. **Reading works from anywhere**
   - Claude Code and file system follow symlinks transparently
   - No difference in behavior

3. **Editing requires attention**
   - Changes always happen in omni-api-mcp (even via symlink)
   - Must commit from omni-api-mcp repo
   - Claude Code in omni-agent can't commit correctly

4. **Use helper scripts**
   - `commit-shared-docs.sh` for easy commits
   - `check-docs-status.sh` to see pending changes

5. **Golden Rule**
   ```
   Documentation changes → Always commit from omni-api-mcp
   ```

---

**Last Updated**: 2025-10-23
**Applies To**: omni-api-mcp + omni-agent shared docs
**Version**: 1.0
