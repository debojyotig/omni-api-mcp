# Development Strategy: Bulletproof Multi-Session Claude Code Development

## Executive Summary

This document outlines a **crash-proof, resume-proof development strategy** for building the complete omni-api ecosystem using Claude Code across multiple sessions (sequential or parallel).

**Based on Anthropic's Official Best Practices** (April 2025):
- ✅ **CLAUDE.md** - Automatic context loading (created at project root)
- ✅ **Explore → Plan → Code → Commit** - Official workflow pattern
- ✅ **Projects Feature** - 200K context window with memory across sessions
- ✅ **Git Workflow** - Branch per feature, worktrees for parallel work
- ✅ **Test-Driven Development** - Write tests before implementation

**Additional Principles:**
1. ✅ **Context Preservation** - Every session has full context via documentation
2. ✅ **Checkpoint System** - Resume from any point without losing progress
3. ✅ **Parallel Workstreams** - Multiple Claude Code sessions can work simultaneously
4. ✅ **Self-Documenting** - Code and progress tracked in real-time
5. ✅ **Failure Recovery** - Any crash/close can be resumed seamlessly

---

## Project Structure Decision: **SEPARATE PROJECTS** ✅

### Recommended Structure

```
~/code/
├── omni-api-mcp/           # MCP Server (this repo)
│   ├── src/
│   ├── docs/               # All design docs (already created)
│   ├── config/
│   └── package.json
│
└── omni-agent/             # Desktop Application (new repo)
    ├── src/
    │   ├── main/           # Electron main process
    │   ├── preload/        # Preload scripts
    │   ├── renderer/       # React app
    │   └── lib/            # Shared libraries
    ├── config/
    ├── docs/               # Symlink to ../omni-api-mcp/docs
    └── package.json
```

### Why Separate Projects?

✅ **Independent Deployment**
- MCP server can be published to npm
- Desktop app distributed via GitHub releases
- Different versioning strategies

✅ **Clear Separation of Concerns**
- MCP server = Node.js backend (no UI)
- Desktop app = Electron + React (UI + orchestration)

✅ **Reusability**
- Other tools can use omni-api-mcp independently
- Desktop app can connect to any MCP server

✅ **Development Workflow**
- Can develop MCP server features without desktop app
- Can iterate on UI without touching MCP server
- Parallel development by different teams

✅ **Testing**
- Unit test MCP server in isolation
- E2E test desktop app with mocked MCP server
- Integration test them together

### How They Connect

```
omni-agent (Desktop App)
    └── spawns subprocess → omni-api-mcp (MCP Server)
                               └── via stdio transport
```

Desktop app references MCP server via:
- **Development**: Relative path `../omni-api-mcp/dist/index.js`
- **Production**: Bundled in `node_modules/@yourorg/omni-api-mcp`

---

## Context Preservation System

### 1. Master Context Document

**Location**: `omni-api-mcp/CLAUDE.md (auto-loads)`

This document contains ALL context needed for any Claude Code session:

```markdown
# Master Context Document

## What We're Building
[Executive summary from all design docs]

## Architecture Overview
[Diagrams and key decisions]

## Current Status
- [ ] Phase 1: Foundation (IN PROGRESS)
- [ ] Phase 2: Desktop App
- [ ] Phase 3: Integrations
- [ ] Phase 4: Polish

## Key Design Documents
- LOCAL_STANDALONE_AGENT_MVP.md - Desktop app design
- PROVEN_TECH_STACK_RESEARCH.md - Tech stack decisions
- STRATEGIC_VALUE_ANALYSIS.md - Product strategy
- DEVELOPMENT_STRATEGY.md - This document

## Implementation Decisions Made
- Using electron-vite (not webpack)
- Separate projects (not monorepo)
- TypeScript throughout
- etc.

## Current Checkpoint
See: .claude-code/CHECKPOINT.md
```

### 2. Checkpoint System

**Location**: `omni-api-mcp/.claude-code/CHECKPOINT.md`

Auto-updated after each major milestone:

```markdown
# Current Checkpoint: Phase 1.2 - MCP Server Enhancements

## Last Completed
- [x] Response Size Manager implemented
- [x] OAuth2 Manager implemented
- [x] Tests passing for auth module

## Currently Working On
- [ ] Implementing Pattern Learning System
- [ ] Location: src/learning/pattern-storage.ts
- [ ] Status: 60% complete, need to add search functionality

## Next Steps
1. Complete pattern search implementation
2. Add integration tests
3. Update documentation

## Known Issues
- None currently

## How to Resume
```bash
cd ~/code/omni-api-mcp
npm test  # Verify all tests pass
# Continue with: src/learning/pattern-storage.ts
```

## Context for Next Session
The pattern learning system stores successful API patterns in SQLite.
Currently implemented: save_api_pattern
Currently working on: search_learned_patterns
Reference: docs/ENHANCEMENT_RESPONSE_SIZE_MANAGEMENT.md
```

### 3. Session Logs

**Location**: `omni-api-mcp/.claude-code/sessions/`

Each session creates a log:

```markdown
# Session 2025-01-23-001

## Date: 2025-01-23 14:30
## Duration: 2 hours
## Checkpoint Start: Phase 1.2
## Checkpoint End: Phase 1.3

## Work Completed
- Implemented search_learned_patterns function
- Added fuzzy search with Levenshtein distance
- Created 15 unit tests
- Updated API documentation

## Files Modified
- src/learning/pattern-storage.ts
- src/learning/pattern-storage.test.ts
- docs/API.md

## Decisions Made
- Using better-sqlite3 for sync API (simpler than async)
- Pattern matching uses weighted scoring (tags: 40%, name: 30%, description: 30%)

## For Next Session
Ready to move to Phase 1.4 - Multi-Server Manager
```

---

## Development Phases & Parallel Workstreams

### Phase 1: Foundation (MCP Server Enhancements)
**Location**: `omni-api-mcp/`
**Duration**: 2-3 weeks
**Can be parallelized**: Yes (4 workstreams)

#### Workstream 1A: Response Size Management
```bash
# Claude Code Session 1
Task: Implement Response Size Manager
Files:
  - src/safety/response-size-manager.ts
  - src/safety/response-size-manager.test.ts
Context Docs:
  - docs/ENHANCEMENT_RESPONSE_SIZE_MANAGEMENT.md
Checkpoint: .claude-code/checkpoint-1a.md
```

#### Workstream 1B: Pattern Learning System
```bash
# Claude Code Session 2 (parallel)
Task: Implement Pattern Learning
Files:
  - src/learning/pattern-storage.ts
  - src/learning/pattern-storage.test.ts
  - src/learning/schema.sql
Context Docs:
  - docs/FEATURE_SERVICE_SME_SYSTEM.md
Checkpoint: .claude-code/checkpoint-1b.md
```

#### Workstream 1C: API Response Helpers
```bash
# Claude Code Session 3 (parallel)
Task: Implement interpret & summarize tools
Files:
  - src/tools/interpret-api-response.ts
  - src/tools/summarize-multi-api-results.ts
Context Docs:
  - docs/ENHANCEMENT_RESPONSE_SIZE_MANAGEMENT.md
Checkpoint: .claude-code/checkpoint-1c.md
```

#### Workstream 1D: Testing & Documentation
```bash
# Claude Code Session 4 (parallel)
Task: Integration tests + docs
Files:
  - tests/integration/
  - docs/API.md
Context Docs:
  - All of the above
Checkpoint: .claude-code/checkpoint-1d.md
```

**Sync Point**: All workstreams complete → Phase 1 complete

---

### Phase 2: Desktop Application (omni-agent)
**Location**: `omni-agent/` (new repo)
**Duration**: 3-4 weeks
**Can be parallelized**: Yes (3 workstreams)

#### Workstream 2A: Electron Setup & MCP Client
```bash
# Claude Code Session 5
Task: Bootstrap electron-vite, connect to MCP
Files:
  - electron/main.ts
  - lib/mcp/multi-server-manager.ts
Context Docs:
  - docs/LOCAL_STANDALONE_AGENT_MVP.md
  - docs/PROVEN_TECH_STACK_RESEARCH.md
Checkpoint: .claude-code/checkpoint-2a.md
```

#### Workstream 2B: LLM Integration & Auth
```bash
# Claude Code Session 6 (parallel)
Task: Universal LLM client + OAuth2
Files:
  - lib/llm/universal-client.ts
  - lib/auth/oauth2-manager.ts
  - config/llm-providers.ts
Context Docs:
  - docs/LOCAL_STANDALONE_AGENT_MVP.md (Universal LLM Client section)
Checkpoint: .claude-code/checkpoint-2b.md
```

#### Workstream 2C: UI Components (React)
```bash
# Claude Code Session 7 (parallel)
Task: Build React UI with shadcn/ui
Files:
  - src/renderer/src/components/
  - src/renderer/src/App.tsx
Context Docs:
  - docs/PROVEN_TECH_STACK_RESEARCH.md (UI Component Library section)
Checkpoint: .claude-code/checkpoint-2c.md
```

**Sync Point**: All workstreams complete → Phase 2 complete

---

### Phase 3: Agent Orchestration
**Location**: `omni-agent/`
**Duration**: 2 weeks
**Sequential** (depends on Phase 2)

#### Session 8: Agent Orchestrator
```bash
Task: Implement agent orchestration with safety
Files:
  - lib/agents/orchestrator.ts
  - lib/agents/on-call-agent.ts
  - lib/agents/incident-agent.ts
Context Docs:
  - docs/LOCAL_STANDALONE_AGENT_MVP.md (Agent Orchestrator section)
Checkpoint: .claude-code/checkpoint-3.md
```

---

### Phase 4: Polish & Distribution
**Location**: Both repos
**Duration**: 1 week
**Can be parallelized**: Yes

#### Workstream 4A: Testing & Bug Fixes
#### Workstream 4B: Documentation & Examples
#### Workstream 4C: Build & Package for Distribution

---

## How to Use This System

### Starting a New Session

1. **Read Master Context**
   ```bash
   cat CLAUDE.md (auto-loads)
   ```

2. **Check Current Checkpoint**
   ```bash
   cat .claude-code/CHECKPOINT.md
   ```

3. **Review Last Session Log**
   ```bash
   cat git log --oneline -10 (recent commits)
   ```

4. **Start Work**
   - Claude Code has all context needed
   - No need to explain what we're building
   - Can resume immediately

### Resuming After Crash/Close

1. **Verify Current State**
   ```bash
   git status
   npm test
   ```

2. **Read Checkpoint**
   - Shows exactly where you were
   - Shows what was completed
   - Shows what's next

3. **Continue**
   - Claude Code picks up from checkpoint
   - No context lost

### Parallel Sessions

1. **Check Available Workstreams**
   ```bash
   cat .claude-code/workstreams.md
   ```

2. **Claim a Workstream**
   ```bash
   echo "Session 2: Workstream 1B claimed by Claude Code instance 2" >> .claude-code/claims.md
   ```

3. **Work Independently**
   - Each workstream has its own checkpoint
   - No file conflicts (different directories)
   - Sync at phase boundaries

---

## Context Documents Structure

### omni-api-mcp/.claude-code/

```
.claude-code/
├── CHECKPOINT.md              # Current workstream status
├── PROGRESS.md                # Overall progress dashboard
├── workstreams.md             # Available parallel work
├── claims.md                  # Who's working on what (for parallel work)
├── checkpoints/               # Detailed task breakdowns per workstream
│   ├── checkpoint-1a.md       # Response Size Management
│   ├── checkpoint-1b.md       # Pattern Learning
│   ├── checkpoint-1c.md       # API Response Helpers
│   └── checkpoint-1d.md       # Testing & Documentation
└── sessions/                  # Optional: session notes (if needed)

Note: CLAUDE.md at project root provides complete context (auto-loaded by Claude Code)
Note: Git commit history serves as audit trail (no separate session logs needed)
```

### Each Checkpoint Contains:

```markdown
# Checkpoint: [Phase].[Workstream]

## Status: [Not Started | In Progress | Completed]

## Context
- What: [Brief description]
- Why: [Reason for this work]
- Reference Docs: [Links to design docs]

## Prerequisites
- [ ] Previous checkpoints completed
- [ ] Dependencies installed
- [ ] Tests passing

## Tasks
- [ ] Task 1: [Description]
- [ ] Task 2: [Description]
- [ ] Task 3: [Description]

## Files to Create/Modify
- src/path/to/file.ts - [Purpose]
- tests/path/to/test.ts - [Purpose]

## Acceptance Criteria
- [ ] All tests pass
- [ ] TypeScript compiles with no errors
- [ ] Documentation updated
- [ ] Checkpoint file updated

## How to Verify Completion
```bash
npm test
npm run type-check
npm run lint
```

## Next Checkpoint
See: checkpoint-[next].md
```

---

## Session Management

### Starting a Development Session

**No scripts needed** - Just start Claude Code and use the existing infrastructure:

```bash
# Check current status
cat .claude-code/CHECKPOINT.md  # What workstream am I on?
git status                       # Any uncommitted changes?
git branch                       # What branch am I on?

# Check recent work
git log --oneline -10           # What was done recently?

# Verify clean state
npm test                        # Do tests pass?
```

**Then tell Claude Code:**
```
I'm starting work on [Workstream Name].

Current context:
- CLAUDE.md will auto-load (no action needed)
- Current checkpoint: .claude-code/CHECKPOINT.md
- Detailed tasks: .claude-code/checkpoints/checkpoint-[X].md

Please read the checkpoint and create a development plan.
```

### During Development

**Commit frequently with checkpoint references:**
```bash
git commit -m "feat: implement X [Checkpoint 1A.1]"
git commit -m "test: add Y tests [Checkpoint 1A.2]"
git commit -m "docs: document Z [Checkpoint 1A.8]"
```

### Ending a Session

**No scripts needed** - Just ensure everything is committed:

```bash
# Commit any remaining work
git status
git add .
git commit -m "wip: checkpoint progress [Checkpoint 1A.3]"

# View what was done this session
git log --oneline --since="2 hours ago"
```

**Audit trail = Git commit history** - All work is tracked in git with checkpoint references

---

## Prompt Templates for Claude Code

### Starting New Session

```
I'm resuming development on [Project: omni-api-mcp | omni-agent].

Context:
- CLAUDE.md will auto-load (no action needed)
- Current checkpoint: .claude-code/CHECKPOINT.md
- Detailed tasks: .claude-code/checkpoints/checkpoint-[X].md
- Recent work: git log --oneline -10

Task: Continue from current checkpoint.

Please:
1. Verify current state (git status, npm test)
2. Review recent commits (git log --oneline -10)
3. Read current checkpoint
4. Continue with next task
5. Commit frequently with checkpoint references
```

### Starting Parallel Workstream

```
I want to work on a parallel workstream: [Workstream Name].

Context:
- CLAUDE.md will auto-load (no action needed)
- Workstreams available: .claude-code/PROGRESS.md
- Workstream tasks: .claude-code/checkpoints/checkpoint-[X].md

Task: Start workstream [X] on new feature branch.

Please:
1. Create feature branch: git checkout -b feature/[name]
2. Read workstream checkpoint
3. Create development plan (use TodoWrite)
4. Start work on first task
5. Commit frequently with checkpoint references
```

### Recovering from Crash

```
Claude Code crashed mid-development. I need to resume.

Context:
- Read: CLAUDE.md (auto-loads)
- Read: .claude-code/CHECKPOINT.md
- Read: git log --oneline -10 (recent commits)

Task: Resume development

Please:
1. Check git status - identify uncommitted changes
2. Review latest session log - understand what was being worked on
3. Run tests - verify current state
4. Analyze uncommitted code - determine if complete or partial
5. Either:
   - Continue if work was almost done
   - OR revert and restart if work was partial/broken
6. Update checkpoint with recovery notes
```

---

## Git Strategy for Multi-Session Development

### Branch Strategy

```
main
├── feature/response-size-manager     (Workstream 1A)
├── feature/pattern-learning          (Workstream 1B)
├── feature/api-helpers               (Workstream 1C)
└── feature/desktop-app-foundation    (Workstream 2A)
```

Each workstream gets its own feature branch.

### Commit Strategy

```bash
# Frequent commits with checkpoint references
git commit -m "feat: implement response size predictor [Checkpoint 1A.1]"
git commit -m "test: add tests for size estimation [Checkpoint 1A.2]"
git commit -m "docs: update API docs [Checkpoint 1A.3]"

# Checkpoint complete
git commit -m "checkpoint: Response Size Manager complete [Checkpoint 1A]"
```

### Merge Strategy

```bash
# Only merge at checkpoint completion
git checkout main
git merge --no-ff feature/response-size-manager
git tag checkpoint-1a
git push origin main --tags
```

---

## Testing & Validation at Checkpoints

Each checkpoint includes validation:

```markdown
## Validation Checklist

### Code Quality
- [ ] `npm run type-check` passes
- [ ] `npm run lint` passes
- [ ] `npm run format:check` passes

### Tests
- [ ] `npm test` passes (all unit tests)
- [ ] `npm run test:integration` passes
- [ ] Coverage > 80%

### Documentation
- [ ] API docs updated
- [ ] Code comments added
- [ ] CHANGELOG.md updated

### Checkpoint
- [ ] Checkpoint file updated with status: "Completed"
- [ ] Session log finalized
- [ ] Next checkpoint identified

### Git
- [ ] All changes committed
- [ ] Feature branch merged to main
- [ ] Tag created: checkpoint-[X]
```

---

## Example: Complete Workflow

### Day 1: Start Phase 1, Workstream 1A

**Session 1 (2 hours)**

```bash
# User starts
# CLAUDE.md auto-loads - just start Claude Code

# User prompts Claude Code:
"I'm starting Phase 1, Workstream 1A - Response Size Manager.
Read: CLAUDE.md (auto-loads)
Read: .claude-code/checkpoints/checkpoint-1a.md
Task: Implement Response Size Manager
Please start from Task 1 in the checkpoint."

# Claude Code works...
# - Creates src/safety/response-size-manager.ts
# - Implements size estimation logic
# - Creates tests
# - Updates checkpoint: Task 1 ✓, Task 2 ✓

# User ends session
./end-session.sh
git commit -m "feat: implement size estimation [Checkpoint 1A.1]"
git push
```

### Day 1: Parallel Session (Workstream 1B)

**Session 2 (2 hours, parallel with Session 1)**

```bash
# Different Claude Code instance / user
# CLAUDE.md auto-loads - just start Claude Code

# User prompts:
"I'm starting Phase 1, Workstream 1B - Pattern Learning.
Read: CLAUDE.md (auto-loads)
Read: .claude-code/checkpoints/checkpoint-1b.md
Task: Implement Pattern Storage
This is parallel to Workstream 1A."

# Claude Code works on different files...
# - Creates src/learning/pattern-storage.ts
# - No conflicts with Session 1
```

### Day 2: Resume Session 1 (After Crash)

**Session 3 (Resume)**

```bash
# Claude Code crashed yesterday mid-work
./check-context.sh  # Shows last checkpoint

# User prompts:
"Claude Code crashed yesterday. I need to resume Workstream 1A.
Read: .claude-code/CHECKPOINT.md
Read: git log --oneline -10 (recent commits)
Task: Resume from where we left off.
Please verify current state first."

# Claude Code:
# 1. Runs `git status` - sees uncommitted changes
# 2. Runs `npm test` - sees 2 tests failing
# 3. Reviews recent commits (`git log --oneline -10`) - sees Task 2 was completed
# 4. Analyzes uncommitted code - sees partial Task 3 implementation
# 5. Fixes the partial work
# 6. Completes Task 3
# 7. Commits with checkpoint reference
```

---

## Emergency Recovery Scenarios

### Scenario 1: Accidentally Deleted Code

```bash
# Check git
git status
git diff HEAD

# Restore from last commit
git restore src/path/to/file.ts

# Resume from checkpoint
cat .claude-code/CHECKPOINT.md  # See what was completed
```

### Scenario 2: Merged Broken Code to Main

```bash
# Find last good checkpoint
git tag | grep checkpoint
git checkout checkpoint-1a  # Last known good

# Create recovery branch
git checkout -b recovery/fix-broken-merge

# Fix and resume
```

### Scenario 3: Lost Track of What You Were Building

```bash
# Read master context
cat CLAUDE.md (auto-loads)

# See full picture
cat docs/LOCAL_STANDALONE_AGENT_MVP.md
cat docs/STRATEGIC_VALUE_ANALYSIS.md

# Check current work
cat .claude-code/CHECKPOINT.md
```

---

## Monitoring Progress

### Progress Dashboard

Create: `.claude-code/PROGRESS.md`

```markdown
# Development Progress

Last Updated: 2025-01-23 16:30

## Overall: 35% Complete

### Phase 1: Foundation (70% Complete)
- [x] Workstream 1A: Response Size Manager ✅
- [x] Workstream 1B: Pattern Learning ✅
- [ ] Workstream 1C: API Helpers (60% complete)
- [ ] Workstream 1D: Testing (Not started)

### Phase 2: Desktop App (15% Complete)
- [x] Workstream 2A: Electron Setup ✅
- [ ] Workstream 2B: LLM Integration (In progress)
- [ ] Workstream 2C: UI Components (Not started)

### Phase 3: Agent Orchestration (Not Started)
- [ ] Workstream 3: Agent Orchestrator

### Phase 4: Polish (Not Started)
- [ ] Testing & Bug Fixes
- [ ] Documentation
- [ ] Distribution

## Velocity
- Average checkpoint completion: 2 days
- Estimated completion: 4-6 weeks
```

---

## Key Takeaways

### ✅ For Maximum Autonomy

1. **Rich Context Documents** - Master context + checkpoints = Claude Code has everything
2. **Granular Checkpoints** - Small, focused tasks = easy to resume
3. **Parallel-Friendly** - Separate workstreams = no conflicts
4. **Self-Documenting** - Session logs = complete audit trail
5. **Crash-Proof** - Git commits + checkpoints = always recoverable

### ✅ For Bulletproof Development

1. **Test at Every Checkpoint** - Catch issues early
2. **Frequent Commits** - Never lose more than 1 hour of work
3. **Separate Projects** - Clear boundaries, independent testing
4. **Documentation First** - Design docs created before code

### ✅ For Scalability

1. **Multiple Sessions** - 2-4 parallel Claude Code instances
2. **Clear Workstreams** - No coordination overhead
3. **Sync Points** - Integrate at phase boundaries
4. **Standard Process** - Same workflow for every session

---

## Next Steps

1. **Create .claude-code/ Directory Structure**
   ```bash
   mkdir -p .claude-code/{sessions,checkpoints,decisions}
   ./scripts/init-checkpoints.sh
   ```

2. **Generate Initial Checkpoints**
   - One checkpoint per workstream
   - Based on design documents

3. **Start First Session**
   ```bash
   # CLAUDE.md auto-loads - just start Claude Code
   # Prompt Claude Code to start Phase 1, Workstream 1A
   ```

4. **Track Progress**
   - Update PROGRESS.md daily
   - Review session logs weekly
   - Merge completed workstreams

---

## Appendix: Checkpoint Templates

### Checkpoint Template: Feature Implementation

```markdown
# Checkpoint: [Phase].[Workstream] - [Feature Name]

## Status: Not Started

## Context
**What**: Implement [feature name]
**Why**: [Business/technical reason]
**Reference**: docs/[DESIGN_DOC].md

## Prerequisites
- [ ] Design document reviewed
- [ ] Dependencies installed: npm install
- [ ] Tests passing: npm test

## Tasks
- [ ] Task 1: [Specific, measurable task]
  - Files: [list]
  - Acceptance: [how to verify]
- [ ] Task 2: [Specific, measurable task]
- [ ] Task 3: [Specific, measurable task]

## Implementation Guide
[Code snippets, architecture notes, gotchas from design doc]

## Testing Requirements
- [ ] Unit tests: [specific test cases]
- [ ] Integration tests: [if applicable]
- [ ] Manual testing: [if applicable]

## Documentation Requirements
- [ ] Code comments
- [ ] API documentation
- [ ] Update CHANGELOG.md

## Validation
```bash
npm run type-check
npm test
npm run lint
```

## Completion Criteria
- [ ] All tasks completed
- [ ] All tests passing
- [ ] Documentation updated
- [ ] Code reviewed (self-review)
- [ ] Checkpoint status updated to "Completed"

## Next Checkpoint
[link to next checkpoint]
```

---

Ready to start! 🚀
