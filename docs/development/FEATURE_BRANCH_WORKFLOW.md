# Feature Branch Workflow for Solo Development

**Purpose**: Guide for managing feature branches and merging to main when working solo (no pull requests, no code review).

**Context**: You're the only developer, using Claude Code for development, working locally until the app gains traction in your org.

---

## Table of Contents

1. [Quick Reference](#quick-reference)
2. [Complete Workflow](#complete-workflow)
3. [Merge Checklist](#merge-checklist)
4. [Claude Code Integration](#claude-code-integration)
5. [Troubleshooting](#troubleshooting)

---

## Quick Reference

### Starting a New Workstream

```bash
# 1. Ensure main is clean
git checkout main
git status  # Should be clean

# 2. Create feature branch
git checkout -b feature/response-size-manager

# 3. Start development with Claude Code
# (Claude Code auto-loads CLAUDE.md)
```

### Completing a Workstream

```bash
# 1. Ensure all work is committed
git status  # Should be clean

# 2. Run tests
npm test

# 3. Switch to main
git checkout main
git pull  # In case you have remote changes

# 4. Merge feature branch (fast-forward preferred)
git merge feature/response-size-manager

# 5. Push to remote (if you have one)
git push origin main

# 6. Delete feature branch
git branch -d feature/response-size-manager
```

---

## Complete Workflow

### Phase 1: Starting a Workstream

**Step 1: Check Current State**

```bash
# Ensure you're on main
git branch  # Current branch shown with *

# Ensure main is clean
git status
# Output should be: "nothing to commit, working tree clean"

# Ensure main is up to date (if you have remote)
git pull origin main
```

**Step 2: Create Feature Branch**

```bash
# Branch naming convention: feature/[workstream-name]
git checkout -b feature/response-size-manager

# Verify branch created
git branch
# Output:
#   main
# * feature/response-size-manager
```

**Branch Naming Convention:**
- `feature/response-size-manager` - New feature (Workstream 1A)
- `feature/pattern-learning` - New feature (Workstream 1B)
- `feature/api-helpers` - New feature (Workstream 1C)
- `docs/testing-guide` - Documentation only
- `chore/update-dependencies` - Maintenance work
- `fix/datadog-auth-bug` - Bug fix

**Step 3: Start Development**

```bash
# Open in VS Code (Claude Code auto-loads CLAUDE.md)
code .

# Tell Claude Code:
"I'm starting Workstream 1A: Response Size Manager.
Current branch: feature/response-size-manager
Follow checkpoint at .claude-code/checkpoints/checkpoint-1a.md
Use test-driven development."
```

### Phase 2: During Development

**Make Frequent Commits**

```bash
# After completing a task from checkpoint
git status
git add [files]
git commit -m "feat: add response size estimator [Checkpoint 1A.1]"

# Reference checkpoint in commit messages
git commit -m "test: add response size manager tests [Checkpoint 1A.2]"
git commit -m "docs: document response size API [Checkpoint 1A.8]"
```

**Check Progress**

```bash
# See commits on feature branch
git log --oneline main..HEAD

# See what's different from main
git diff main

# Check how many commits ahead
git rev-list --count main..HEAD
```

**Update from Master (if needed)**

If main changes while you're working on feature branch:

```bash
# Save your work first
git status  # Ensure clean or commit changes

# Get latest main
git checkout main
git pull

# Go back to feature branch and rebase
git checkout feature/response-size-manager
git rebase main

# Or merge main into feature (alternative)
git merge main
```

### Phase 3: Completing a Workstream

**Step 1: Pre-Merge Checklist**

```bash
# 1. Ensure all work is committed
git status
# Output: "nothing to commit, working tree clean"

# 2. Run full test suite
npm test

# 3. Run linter
npm run lint

# 4. Build project
npm run build

# 5. Check for uncommitted changes
git status
```

**If any checks fail, fix issues and commit before proceeding.**

**Step 2: Update Checkpoint Status**

Update `.claude-code/CHECKPOINT.md` to mark workstream complete:

```markdown
# Current Checkpoint: Phase 1, Workstream 1A - COMPLETED ✅

## What's Next
Ready to begin Workstream 1B: Pattern Learning System
```

```bash
git add .claude-code/CHECKPOINT.md
git commit -m "chore: mark Workstream 1A complete"
```

**Step 3: Merge to Master**

```bash
# Switch to main
git checkout main

# Ensure main is clean
git status

# Pull latest (if you have remote)
git pull origin main

# Merge feature branch (fast-forward if possible)
git merge feature/response-size-manager

# If no conflicts, merge completes
# If conflicts, resolve them (see troubleshooting)
```

**Merge Strategies:**

**Fast-Forward Merge (Preferred for Solo Dev):**
```bash
# This is the default, creates linear history
git merge feature/response-size-manager

# Verify it was fast-forward
git log --oneline -1
# Should show your latest feature commit
```

**Merge Commit (If you want explicit merge points):**
```bash
# Creates a merge commit even if fast-forward possible
git merge --no-ff feature/response-size-manager -m "Merge: Workstream 1A - Response Size Manager

Complete implementation of response size management system:
- Response size predictor
- Request optimizer
- Token budget manager
- Comprehensive tests
- Documentation

[Checkpoint 1A Complete]
"
```

**Step 4: Verify Merge**

```bash
# Check git log
git log --oneline -5

# Ensure tests still pass on main
npm test

# Check status
git status  # Should be clean
```

**Step 5: Push to Remote (if applicable)**

```bash
# Push main
git push origin main

# If you pushed feature branch earlier, delete remote branch
git push origin --delete feature/response-size-manager
```

**Step 6: Clean Up Local Branch**

```bash
# Delete local feature branch
git branch -d feature/response-size-manager

# Verify deletion
git branch
# Should only show main (and any other active branches)
```

**Step 7: Update Progress Tracking**

Update `.claude-code/PROGRESS.md`:

```markdown
## Phase 1: Foundation

### Workstream 1A: Response Size Management ✅
**Status**: Completed
**Branch**: feature/response-size-manager (merged to main)
**Commits**: 15 commits
**Completed**: 2025-10-25

### Workstream 1B: Pattern Learning System
**Status**: In Progress
**Branch**: feature/pattern-learning
**Started**: 2025-10-25
```

```bash
git add .claude-code/PROGRESS.md
git commit -m "chore: update progress - Workstream 1A complete"
git push origin main
```

---

## Merge Checklist

Use this checklist before merging any feature branch to main:

```
Pre-Merge Checklist for [workstream name]

□ All work committed (git status clean)
□ All tests passing (npm test)
□ Linter passing (npm run lint)
□ Build succeeds (npm run build)
□ Documentation updated
□ Checkpoint marked complete in .claude-code/CHECKPOINT.md
□ Feature branch is up to date with main

Merge Process:
□ Switched to main (git checkout main)
□ Pulled latest main (git pull)
□ Merged feature branch (git merge feature/...)
□ Verified tests still pass on main
□ Pushed to remote (git push origin main)
□ Deleted feature branch (git branch -d feature/...)
□ Updated .claude-code/PROGRESS.md
□ Ready to start next workstream
```

---

## Claude Code Integration

### Prompt Templates for Claude Code

#### Starting a New Workstream

```
I'm starting a new workstream.

Context:
- Current branch: main
- Workstream: 1A - Response Size Manager
- Checkpoint: .claude-code/checkpoints/checkpoint-1a.md

Tasks:
1. Create feature branch: git checkout -b feature/response-size-manager
2. Verify CLAUDE.md is loaded
3. Read checkpoint file
4. Create development plan using TodoWrite
5. Begin implementation with TDD

Please start by creating the feature branch and reading the checkpoint.
```

#### Completing a Workstream

```
I'm ready to merge this workstream to main.

Context:
- Current branch: feature/response-size-manager
- Workstream: 1A - Response Size Manager
- Checkpoint: .claude-code/checkpoints/checkpoint-1a.md

Pre-Merge Checklist:
1. Verify all work committed (git status)
2. Run tests (npm test)
3. Run linter (npm run lint)
4. Run build (npm run build)
5. Update .claude-code/CHECKPOINT.md (mark complete)

Then guide me through merge process:
1. Switch to main
2. Merge feature branch
3. Verify tests on main
4. Clean up feature branch
5. Update progress tracking

Please start with the pre-merge checklist.
```

#### Starting Next Workstream After Merge

```
I just completed Workstream 1A and merged to main.

Context:
- Current branch: main (feature/response-size-manager deleted)
- Completed: Workstream 1A
- Next: Workstream 1B - Pattern Learning System

Tasks:
1. Verify we're on clean main
2. Create new feature branch: git checkout -b feature/pattern-learning
3. Read checkpoint: .claude-code/checkpoints/checkpoint-1b.md
4. Create development plan
5. Begin implementation

Please start the next workstream.
```

### Claude Code Commands

**Check Pre-Merge Status:**
```
Run pre-merge checklist:
1. git status (should be clean)
2. npm test (should pass)
3. npm run lint (should pass)
4. npm run build (should succeed)

Report results before we merge.
```

**Execute Merge:**
```
Execute merge to main:
1. git checkout main
2. git pull origin main
3. git merge feature/response-size-manager
4. npm test (verify on main)
5. git push origin main
6. git branch -d feature/response-size-manager

Execute steps sequentially, stop if any fail.
```

**Verify Clean State:**
```
Verify clean state after merge:
1. git branch (should show only main)
2. git status (should be clean)
3. git log --oneline -3 (show recent commits)
4. npm test (verify tests pass)

Report status.
```

---

## Troubleshooting

### Problem: Tests Fail Before Merge

**Symptom:**
```bash
git checkout main
git merge feature/response-size-manager
# Tests fail after merge
```

**Solution:**
```bash
# Abort merge if not committed yet
git merge --abort

# Go back to feature branch
git checkout feature/response-size-manager

# Fix tests
npm test  # Identify failures
# Fix issues
git add .
git commit -m "fix: resolve test failures before merge"

# Try merge again
git checkout main
git merge feature/response-size-manager
npm test  # Should pass now
```

### Problem: Merge Conflicts

**Symptom:**
```bash
git merge feature/response-size-manager
# CONFLICT (content): Merge conflict in src/file.ts
```

**Solution:**
```bash
# See conflicted files
git status

# Open conflicted files, resolve conflicts
code src/file.ts

# Look for conflict markers:
# <<<<<<< HEAD (main)
# [main version]
# =======
# [feature branch version]
# >>>>>>> feature/response-size-manager

# Edit to keep desired code, remove markers

# Stage resolved files
git add src/file.ts

# Complete merge
git commit -m "Merge: Workstream 1A - Response Size Manager

Resolved conflicts in:
- src/file.ts

[Checkpoint 1A Complete]
"

# Verify tests pass
npm test
```

### Problem: Accidentally Merged Incomplete Work

**Symptom:**
```bash
# Realized I merged too early, work is incomplete
```

**Solution:**
```bash
# Undo merge (if not pushed yet)
git reset --hard HEAD~1

# Or revert merge (if already pushed)
git revert -m 1 HEAD

# Go back to feature branch
git checkout feature/response-size-manager

# Complete remaining work
# ...

# Merge again when ready
git checkout main
git merge feature/response-size-manager
```

### Problem: Forgot to Delete Feature Branch

**Symptom:**
```bash
git branch
# Shows many old feature branches
```

**Solution:**
```bash
# List all branches
git branch

# Delete merged branches
git branch -d feature/old-branch-1
git branch -d feature/old-branch-2

# Force delete if needed (use cautiously)
git branch -D feature/old-branch

# Delete remote branches
git push origin --delete feature/old-branch
```

### Problem: Need to Update Feature Branch from Master

**Symptom:**
```bash
# Master has changes I need in my feature branch
```

**Solution:**
```bash
# Option 1: Rebase (cleaner history)
git checkout feature/my-feature
git rebase main
# Resolve conflicts if any
git add .
git rebase --continue

# Option 2: Merge (preserves history)
git checkout feature/my-feature
git merge main
# Resolve conflicts if any
git add .
git commit
```

---

## Best Practices

### DO ✅

- ✅ Create feature branch for each workstream
- ✅ Run full test suite before merging
- ✅ Keep feature branches short-lived (days, not weeks)
- ✅ Commit frequently on feature branch
- ✅ Delete feature branch after merge
- ✅ Update progress tracking after merge
- ✅ Verify tests pass on main after merge

### DON'T ❌

- ❌ Merge without running tests
- ❌ Leave feature branches undeleted
- ❌ Work directly on main
- ❌ Merge incomplete work
- ❌ Skip linting before merge
- ❌ Forget to update progress tracking
- ❌ Merge with uncommitted changes

### Naming Conventions

**Branches:**
- `feature/[name]` - New features
- `fix/[name]` - Bug fixes
- `docs/[name]` - Documentation
- `chore/[name]` - Maintenance

**Commits:**
- Include checkpoint reference: `[Checkpoint 1A.1]`
- Use conventional commits: `feat:`, `fix:`, `docs:`, `test:`, `chore:`

**Merge Commits:**
- Include workstream completion: `[Checkpoint 1A Complete]`
- Summarize what was accomplished

---

## Example Session

### Complete Example: Workstream 1A

```bash
# === Starting Workstream ===

# Verify clean main
git checkout main
git status  # Clean
git pull    # Up to date

# Create feature branch
git checkout -b feature/response-size-manager
git branch  # Verify

# Open Claude Code
code .

# Claude Code session...
# (Multiple commits during development)

# === After 3 days of development ===

# Check current state
git log --oneline main..HEAD
# Shows 15 commits

# === Ready to Merge ===

# Ensure all work committed
git status  # Clean

# Run tests
npm test  # All pass ✅

# Run linter
npm run lint  # Pass ✅

# Build
npm run build  # Success ✅

# Update checkpoint
code .claude-code/CHECKPOINT.md
# Mark 1A complete, set next to 1B
git add .claude-code/CHECKPOINT.md
git commit -m "chore: mark Workstream 1A complete"

# Switch to main
git checkout main

# Pull latest
git pull origin main  # Up to date

# Merge feature
git merge feature/response-size-manager
# Fast-forward merge, 16 commits

# Verify tests on main
npm test  # All pass ✅

# Push to remote
git push origin main

# Delete feature branch
git branch -d feature/response-size-manager

# Update progress
code .claude-code/PROGRESS.md
# Mark 1A complete, set 1B in progress
git add .claude-code/PROGRESS.md
git commit -m "chore: update progress - Workstream 1A complete"
git push origin main

# Verify clean state
git branch  # Only main
git status  # Clean
git log --oneline -3  # Shows recent commits

# === Ready for Next Workstream ===

git checkout -b feature/pattern-learning
# Start Workstream 1B...
```

---

## Summary

### Key Points

1. **One Feature Branch per Workstream**
   - Create: `git checkout -b feature/[name]`
   - Delete after merge: `git branch -d feature/[name]`

2. **Pre-Merge Checklist**
   - All work committed
   - Tests pass
   - Linter pass
   - Build succeeds
   - Documentation updated

3. **Merge Process**
   - Switch to main
   - Pull latest
   - Merge feature branch
   - Verify tests on main
   - Push to remote
   - Delete feature branch

4. **No Pull Requests Needed**
   - Solo development = direct merge to main
   - Run tests locally instead of CI
   - Manual verification replaces code review

5. **Clean History**
   - Fast-forward merges preferred
   - Delete branches after merge
   - Update progress tracking

### Commands Quick Reference

```bash
# Start workstream
git checkout -b feature/[name]

# During development
git add . && git commit -m "feat: ... [Checkpoint X]"

# Before merge
npm test && npm run lint && npm run build

# Merge
git checkout main
git merge feature/[name]
npm test
git push origin main
git branch -d feature/[name]
```

---

**Last Updated**: 2025-10-23
**Applies To**: omni-api-mcp, omni-agent
**Version**: 1.0
