# Documentation Index

> **Note**: This docs folder is symlinked to omni-agent project. Documents are organized by relevance to both projects.

---

## 🏗️ Architecture (Both Projects)

Core design and architecture documents relevant to both omni-api-mcp and omni-agent.

### [LOCAL_STANDALONE_AGENT_MVP.md](architecture/LOCAL_STANDALONE_AGENT_MVP.md)
**Desktop Application Architecture**
- Complete omni-agent architecture
- Multi-MCP server manager design
- Universal LLM client (Azure, AWS, GCP)
- Agent orchestrator with safety features
- Electron + React implementation details

**Relevant to**: Both projects (omni-agent implements this, omni-api-mcp integrates with it)

---

### [PROVEN_TECH_STACK_RESEARCH.md](architecture/PROVEN_TECH_STACK_RESEARCH.md)
**Technology Stack Research & Decisions**
- electron-vite boilerplate (vs webpack)
- Multi-MCP server patterns from Claude Desktop, VS Code, Cursor
- shadcn/ui component library
- Production examples (Slack, VS Code, Discord)
- Database and state management choices

**Relevant to**: Both projects (both use electron-vite, TypeScript, etc.)

---

### [STRATEGIC_VALUE_ANALYSIS.md](architecture/STRATEGIC_VALUE_ANALYSIS.md)
**Product Strategy & Market Positioning**
- Why omni-api-mcp vs official MCP servers?
- API Gateway pattern justification
- Enterprise value propositions
- Competitive advantages
- Hybrid approach (omni-api-mcp + official servers)

**Relevant to**: Both projects (explains why the ecosystem exists)

---

## 💻 Development (Both Projects)

Development guides and best practices used by both projects.

### [DEVELOPMENT_STRATEGY.md](development/DEVELOPMENT_STRATEGY.md)
**Bulletproof Multi-Session Development Workflow**
- Crash-proof development strategy
- Checkpoint system for resume capability
- Parallel workstream coordination
- Context preservation across sessions
- Git workflow and branching strategy

**Relevant to**: Both projects (same development methodology)

---

### [ANTHROPIC_OFFICIAL_PRACTICES.md](development/ANTHROPIC_OFFICIAL_PRACTICES.md)
**Anthropic Official Best Practices (April 2025)**
- CLAUDE.md auto-loading
- Explore → Plan → Code → Commit workflow
- Test-Driven Development with Claude Code
- Git workflow patterns
- Long context management tips

**Relevant to**: Both projects (both use Claude Code)

---

### [SETUP_OMNI_AGENT_PROJECT.md](development/SETUP_OMNI_AGENT_PROJECT.md)
**Setup Guide for omni-agent Project**
- Step-by-step project creation
- Dependency installation
- Parallel development setup
- Symlink to design docs
- Bootstrap script usage

**Relevant to**: Reference documentation (setup complete, kept for historical context)

---

### [ARCHIVAL_GUIDE.md](development/ARCHIVAL_GUIDE.md)
**Repository Archival & Cleanup Guide**
- When and what to archive
- Systematic archival process
- Archive structure and documentation
- Templates and examples
- Quick reference commands for Claude Code

**Relevant to**: Both projects (maintaining clean repositories)

**Usage**: Give this guide to Claude Code when you want to clean up old files, outdated documentation, or archive completed phase artifacts.

---

### [SYMLINK_WORKFLOW.md](development/SYMLINK_WORKFLOW.md)
**Shared Documentation Symlink Workflow**
- How the docs/ symlink works between projects
- Git behavior with symlinks explained
- Claude Code behavior with symlinks
- Correct workflow for editing shared docs
- Helper scripts for easy commits
- Troubleshooting common issues

**Relevant to**: Both projects (docs folder is symlinked from omni-agent to omni-api-mcp)

**Critical**: Read this if you're editing documentation from omni-agent or using Claude Code in omni-agent context. All doc changes must be committed from omni-api-mcp.

---

### [FEATURE_BRANCH_WORKFLOW.md](development/FEATURE_BRANCH_WORKFLOW.md)
**Feature Branch & Merge Workflow for Solo Development**
- Creating feature branches for workstreams
- Complete merge workflow without pull requests
- Pre-merge checklist and verification
- Claude Code integration prompts
- Troubleshooting merge conflicts
- Best practices for solo development

**Relevant to**: Both projects (same git workflow)

**Usage**: Read this before starting each new workstream and when ready to merge to master. Explains how to merge feature branches without pull requests since you're the only developer.

---

## 🎯 Features (omni-api-mcp Specific)

Feature specifications specific to the omni-api-mcp MCP server.

### [ENHANCEMENT_RESPONSE_SIZE_MANAGEMENT.md](features/ENHANCEMENT_RESPONSE_SIZE_MANAGEMENT.md)
**Response Size Management System**
- Response size predictor (prevents crashes)
- Request optimizer (auto-reduces parameters)
- Token budget manager
- Generic optimization strategies for any API

**Relevant to**: omni-api-mcp only (MCP server feature)

---

### [FEATURE_SERVICE_SME_SYSTEM.md](features/FEATURE_SERVICE_SME_SYSTEM.md)
**Service Subject Matter Expertise System**
- Knowledge base architecture
- Structured API documentation (YAML)
- Endpoint catalogs, query syntax, filters
- Pattern recommendations

**Relevant to**: omni-api-mcp only (MCP server feature)

---

### [IMPLEMENTATION_EXAMPLE.md](features/IMPLEMENTATION_EXAMPLE.md)
**Implementation Examples**
- Real-world examples of response size management
- Generic parameter detection across APIs
- DataDog, GitHub, Stripe example implementations

**Relevant to**: omni-api-mcp only (MCP server examples)

---

## 📊 Examples

Real-world usage examples and incident reports.

### [DataDog Investigation Example](examples/datadog-investigation/)
**MCU Claims Aggregate API Incident Report**
- Complete incident analysis using omni-api-mcp
- DataDog API usage examples
- Root cause analysis methodology
- 615,740 errors analyzed across 4 hours
- Demonstrates cross-service correlation capabilities

**Files**:
- `MCU_Claims_Aggregate_API_Incident_Report.md` - Full markdown report
- `MCU_Claims_Aggregate_API_Incident_Report.pdf` - PDF version

**Relevant to**: Example output from omni-api-mcp tools

---

## 📚 Legacy Documentation (Root Level)

These older docs remain in the root for backwards compatibility but are less relevant now:

- `API.md` - API reference (may be outdated)
- `BEST_PRACTICES.md` - General best practices
- `CONFIGURATION.md` - Configuration guide
- `DESIGN.md` - Original design document
- `EXAMPLES.md` - Usage examples
- `LLM_CONSIDERATIONS.md` - LLM integration notes
- `OBSERVABILITY_OPTIONS.md` - Observability options
- `PATTERN_LEARNING.md` - Pattern learning notes
- `QUICK_START.md` - Quick start guide
- `README.md` - General README

**Note**: These may be outdated. Refer to the organized docs above for current documentation.

---

## 🗺️ Documentation Map by Use Case

### I want to understand the overall system
→ Read: [STRATEGIC_VALUE_ANALYSIS](architecture/STRATEGIC_VALUE_ANALYSIS.md)

### I want to build the desktop app (omni-agent)
→ Read: [LOCAL_STANDALONE_AGENT_MVP](architecture/LOCAL_STANDALONE_AGENT_MVP.md)
→ Read: [PROVEN_TECH_STACK_RESEARCH](architecture/PROVEN_TECH_STACK_RESEARCH.md)

### I want to add features to the MCP server (omni-api-mcp)
→ Read: [ENHANCEMENT_RESPONSE_SIZE_MANAGEMENT](features/ENHANCEMENT_RESPONSE_SIZE_MANAGEMENT.md)
→ Read: [FEATURE_SERVICE_SME_SYSTEM](features/FEATURE_SERVICE_SME_SYSTEM.md)

### I want to start developing with Claude Code
→ Read: [DEVELOPMENT_STRATEGY](development/DEVELOPMENT_STRATEGY.md)
→ Read: [ANTHROPIC_OFFICIAL_PRACTICES](development/ANTHROPIC_OFFICIAL_PRACTICES.md)

### I want to see real-world usage examples
→ Read: [DataDog Investigation Example](examples/datadog-investigation/)

---

## 📝 Contributing to Documentation

When adding new documentation:

1. **Determine relevance**:
   - Both projects → `architecture/` or `development/`
   - omni-api-mcp only → `features/`
   - Examples/outputs → `examples/`

2. **Follow naming conventions**:
   - Use SCREAMING_SNAKE_CASE for document names
   - Use descriptive names (not just "feature1.md")
   - Add to this INDEX.md with proper categorization

3. **Update symlinks**:
   - Remember that omni-agent sees this via symlink
   - Keep shared docs accessible to both projects

---

**Last Updated**: 2025-01-24
**Maintained By**: omni-api-mcp project
**Symlinked To**: omni-agent/docs/
