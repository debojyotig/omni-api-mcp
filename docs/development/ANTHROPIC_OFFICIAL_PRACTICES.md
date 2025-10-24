# Anthropic Official Best Practices (Applied to Our Project)

## Source
- **Anthropic Engineering Blog**: "Claude Code Best Practices" (April 2025)
- **Official Docs**: docs.anthropic.com & docs.claude.com
- **Projects Feature**: 200K context with memory across sessions

---

## 1. CLAUDE.md - Automatic Context Loading ✅

**What**: Special file at project root that Claude automatically reads
**Location**: `omni-api-mcp/CLAUDE.md` (already created)

**Purpose**:
> "The CLAUDE.md file is the most important tool you have for guiding the AI" - Anthropic

**Our Implementation**:
- Project overview and architecture
- Current status and progress
- Key files and structure
- Development workflow
- Common tasks

**Benefits**:
- ✅ Claude automatically reads this on every invocation
- ✅ No need to repeat context across sessions
- ✅ Consistent understanding of project

---

## 2. Explore → Plan → Code → Commit Workflow ✅

**Official Pattern from Anthropic**:

```
1. EXPLORE
   - Have Claude read relevant files
   - Understand current state
   - Identify what needs to change

2. PLAN
   - Generate a detailed plan
   - Use "think harder" for complex tasks
   - Break down into small steps

3. CODE
   - Implement iteratively
   - Verify at each step
   - Run tests frequently

4. COMMIT
   - Commit with descriptive messages
   - Reference checkpoints
   - Create PR if ready
```

**Our Implementation**:

```bash
# Just start Claude Code - CLAUDE.md auto-loads automatically
# Check current status:
cat .claude-code/CHECKPOINT.md

# User prompt to Claude Code:
"I'm starting Workstream 1A: Response Size Manager.
Read: .claude-code/checkpoints/checkpoint-1a.md
Read: docs/features/ENHANCEMENT_RESPONSE_SIZE_MANAGEMENT.md
Create a plan using TodoWrite, then implement with TDD."

# Claude reads:
# - CLAUDE.md (automatic - no action needed)
# - .claude-code/checkpoints/checkpoint-1a.md (explicit)
# - docs/features/ENHANCEMENT_RESPONSE_SIZE_MANAGEMENT.md (explicit)
# - src/safety/ (exploration)

# Claude creates plan (using TodoWrite)

# Claude implements with tests (TDD)

# Claude commits at checkpoints
git commit -m "feat: implement size predictor [Checkpoint 1A.1]"
```

---

## 3. Projects Feature - 200K Context with Memory ✅

**What**: Claude.ai feature for maintaining context across conversations

**Capabilities**:
- 200K token context window (equivalent of 500-page book)
- Add documents, code, and insights
- Context persists across multiple conversations
- Memory tool (beta) - file-based knowledge storage

**How We Use It**:

1. **Create Claude Project**: "omni-api Development"

2. **Add to Project Knowledge**:
   - Upload all docs from `docs/` folder:
     - LOCAL_STANDALONE_AGENT_MVP.md
     - PROVEN_TECH_STACK_RESEARCH.md
     - STRATEGIC_VALUE_ANALYSIS.md
     - DEVELOPMENT_STRATEGY.md
   - Add CLAUDE.md
   - Add current checkpoint

3. **Use Across Sessions**:
   - Claude remembers architecture decisions
   - No need to re-upload context
   - Can reference previous conversations
   - Memory tool stores learnings in CLAUDE.md

**Memory Tool** (Beta):
- Stores info in CLAUDE.md using Markdown
- Builds knowledge base over time
- Maintains project state across sessions
- 39% performance improvement with memory + context editing

---

## 4. Git Workflow - Branch Per Feature ✅

**Official Recommendation from Anthropic**:

> "Always start by having Claude create a new Git branch for every new feature or bug fix—this acts as a safety net"

**Our Git Strategy**:

```bash
# Feature branches
main
├── feature/response-size-manager     (Workstream 1A)
├── feature/pattern-learning          (Workstream 1B)
├── feature/api-helpers               (Workstream 1C)
└── feature/desktop-app-foundation    (Workstream 2A)

# Commit pattern
git commit -m "feat: implement response size predictor [Checkpoint 1A.1]"
git commit -m "test: add tests for size estimation [Checkpoint 1A.2]"
git commit -m "checkpoint: Response Size Manager complete [Checkpoint 1A]"

# Merge only at checkpoint completion
git checkout main
git merge --no-ff feature/response-size-manager
git tag checkpoint-1a
```

**Git Worktrees for Parallel Development**:

```bash
# Main working directory
cd ~/code/omni-api-mcp

# Create worktrees for parallel work
git worktree add ../omni-api-mcp-workstream-1b feature/pattern-learning
git worktree add ../omni-api-mcp-workstream-1c feature/api-helpers

# Run 3 Claude Code sessions in parallel
# Session 1: ~/code/omni-api-mcp (workstream 1A)
# Session 2: ~/code/omni-api-mcp-workstream-1b (workstream 1B)
# Session 3: ~/code/omni-api-mcp-workstream-1c (workstream 1C)
```

---

## 5. Test-Driven Development (TDD) ✅

**Official Recommendation**:

> "Test-driven development becomes even more powerful with agentic coding: Ask Claude to write tests based on expected input/output pairs"

**Our TDD Workflow**:

```bash
# Step 1: Write tests first
# User prompt:
"Implement Response Size Manager using TDD.
Start by writing tests for:
1. Parameter-based size estimation
2. Historical size estimation
3. Request optimization
Create tests that match the design in ENHANCEMENT_RESPONSE_SIZE_MANAGEMENT.md"

# Claude creates: src/safety/response-size-manager.test.ts
# With concrete test cases:
test('estimates size from limit parameter', () => {
  const estimate = manager.estimateSize({
    service: 'datadog',
    queryParams: { limit: 100 }
  });
  expect(estimate.estimatedTokens).toBeGreaterThan(0);
});

# Step 2: Commit tests
git commit -m "test: add response size manager tests [Checkpoint 1A.1]"

# Step 3: Implement to pass tests
# Claude creates: src/safety/response-size-manager.ts

# Step 4: Run tests iteratively
npm test -- response-size-manager.test.ts

# Step 5: Commit implementation
git commit -m "feat: implement response size manager [Checkpoint 1A.2]"
```

**Advantages with Claude Code**:
- Claude writes comprehensive test suites
- Explicit about not creating mock implementations
- Iterative: test → implement → verify → repeat
- Can use subagents to verify correctness

---

## 6. Long Context Tips ✅

**From Official Docs**: docs.anthropic.com/claude/docs/long-context-window-tips

### Put Documents at Top

```markdown
# Prompt structure for Claude Code sessions

## Context Documents (at top)
<documents>
<document index="1">
<source>ENHANCEMENT_RESPONSE_SIZE_MANAGEMENT.md</source>
<document_content>
[Full content...]
</document_content>
</document>

<document index="2">
<source>CLAUDE.md</source>
<document_content>
[Full content...]
</document_content>
</document>
</documents>

## Instructions (below documents)
Implement the Response Size Manager as described in document 1.
Use TDD approach. Start with tests.
```

**Performance**: Up to 30% improvement with this structure

### Use XML Tags for Organization

```xml
<project_context>
  <architecture>...</architecture>
  <current_status>...</current_status>
  <design_decisions>...</design_decisions>
</project_context>

<task>
  <goal>Implement Response Size Manager</goal>
  <approach>Test-Driven Development</approach>
  <files>
    <file>src/safety/response-size-manager.ts</file>
    <file>src/safety/response-size-manager.test.ts</file>
  </files>
</task>
```

### Quote Grounding

```markdown
Ask Claude to find relevant quotes before answering:

"Before implementing, please:
1. Read ENHANCEMENT_RESPONSE_SIZE_MANAGEMENT.md
2. Find and quote the sections describing:
   - Response Size Predictor architecture
   - Size estimation algorithms
   - Optimization strategies
3. Then create implementation plan based on these quotes"
```

**Benefit**: Reduces hallucination, grounds responses in docs

---

## 7. Prompt Templates for Our Project

### Starting Fresh Session

```
I'm starting work on omni-api-mcp.

Context:
- CLAUDE.md is at project root (you'll read automatically)
- Current checkpoint: .claude-code/CHECKPOINT.md
- Last session: .claude-code/sessions/latest.md

Workflow:
1. EXPLORE - Read checkpoint and relevant files
2. PLAN - Create plan for current task (use TodoWrite)
3. CODE - Implement using TDD
4. COMMIT - Commit at checkpoints

Task: Continue from current checkpoint.

Please start by reading the checkpoint and exploring relevant files.
```

### Starting New Feature (TDD)

```
I want to implement a new feature using Test-Driven Development.

Context:
- CLAUDE.md (automatic)
- Design doc: docs/ENHANCEMENT_RESPONSE_SIZE_MANAGEMENT.md
- Feature: Response Size Manager

Workflow (TDD):
1. Create new branch: feature/response-size-manager
2. Write comprehensive tests first
3. Commit tests
4. Implement to pass tests
5. Iterate until all tests pass
6. Update checkpoint

Please start by creating the branch and writing tests.
```

### Parallel Workstream

```
I want to work on a parallel workstream while another Claude instance is active.

Context:
- CLAUDE.md (automatic)
- Available workstreams: .claude-code/workstreams.md
- Current claims: .claude-code/claims.md

Task: Start workstream 1B (Pattern Learning)

Please:
1. Verify workstream 1B is not claimed
2. Create worktree for parallel development
3. Claim workstream (update claims.md)
4. Read workstream checkpoint
5. Start TDD workflow

Use git worktree for isolation.
```

### Recovering from Crash

```
Claude Code crashed mid-development.

Context:
- CLAUDE.md (automatic)
- Checkpoint: .claude-code/CHECKPOINT.md
- Last session: .claude-code/sessions/latest.md

Recovery steps:
1. Run: git status (identify uncommitted changes)
2. Run: npm test (verify current state)
3. Read: last session log (understand what was being worked on)
4. Analyze: uncommitted code (complete or partial?)
5. Decision:
   - If nearly complete: finish and commit
   - If partial/broken: revert and restart

Please start recovery process.
```

---

## 8. Our Custom Enhancements (Beyond Anthropic)

### Checkpoint System

**Why**: More granular than git commits, tracks sub-tasks
**What**: `.claude-code/checkpoints/` directory with task lists
**How**: Update checkpoint file as you complete tasks

### Audit Trail

**Why**: Track all development sessions, decisions, and progress
**What**: Git commit history with checkpoint references
**How**: Frequent commits with descriptive messages referencing checkpoints
**Example**: `git commit -m "feat: add size predictor [Checkpoint 1A.1]"`
**View history**: `git log --oneline -- [file/directory]`

### Progress Dashboard

**Why**: High-level view of overall progress
**What**: `.claude-code/PROGRESS.md` with phase completion
**How**: Updated at phase boundaries

### Workstream Management

**Why**: Coordinate parallel Claude Code instances
**What**: `.claude-code/workstreams.md` + `claims.md`
**How**: Claim workstream before starting, release when done

---

## 9. Best Practices Summary

| Practice | Source | Our Implementation |
|----------|--------|-------------------|
| **CLAUDE.md** | Anthropic Official | ✅ Created at root |
| **Explore → Plan → Code → Commit** | Anthropic Official | ✅ Our workflow pattern |
| **Projects Feature** | Anthropic Official | ✅ Use for 200K context |
| **Git Branch per Feature** | Anthropic Official | ✅ Feature branches |
| **Git Worktrees** | Anthropic Official | ✅ For parallel work |
| **Test-Driven Development** | Anthropic Official | ✅ Tests before code |
| **Long Context Tips** | Anthropic Docs | ✅ Docs at top, XML tags |
| **Checkpoint System** | Custom | ✅ Granular task tracking |
| **Git Commit History** | Standard Practice | ✅ Audit trail via commits |
| **Workstream Coordination** | Custom | ✅ Parallel development |

---

## 10. Quick Reference

### Essential Files (Claude Reads Automatically)
- `CLAUDE.md` - Project context (auto-loaded by Claude Code)
- `.claude-code/CHECKPOINT.md` - Current workstream status
- `.claude-code/PROGRESS.md` - Overall progress dashboard
- `.claude-code/checkpoints/checkpoint-[X].md` - Detailed task lists

### Essential Commands
```bash
# Check current status
cat .claude-code/CHECKPOINT.md
git status
git branch

# Verify state before starting
npm test
npm run lint
npm run build

# View recent work
git log --oneline -10

# Check documentation status (if editing docs)
./scripts/check-docs-status.sh

# Commit with checkpoint reference
git commit -m "feat: ... [Checkpoint 1A.1]"
```

### Session Workflow
1. **Explore** - Read checkpoint, explore files
2. **Plan** - Create plan with TodoWrite
3. **Code** - TDD (tests → implement → verify)
4. **Commit** - Frequent commits with checkpoint refs
5. **Update** - Update checkpoint file

### Recovery Workflow
1. **Read** - CLAUDE.md + checkpoint + last session
2. **Verify** - git status + npm test
3. **Analyze** - Understand current state
4. **Continue** - Resume or restart as appropriate

---

## References

- **Anthropic Engineering**: https://www.anthropic.com/engineering/claude-code-best-practices
- **Claude Docs**: https://docs.anthropic.com
- **Long Context Tips**: https://docs.anthropic.com/claude/docs/long-context-window-tips
- **Projects Feature**: https://www.anthropic.com/news/projects
- **Context Management**: https://www.anthropic.com/news/context-management
