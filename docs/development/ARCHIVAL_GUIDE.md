# Repository Archival Guide

**Purpose**: Systematic guide for archiving outdated files, scripts, and documentation to maintain clean repositories during development of omni-api-mcp and omni-agent projects.

**When to Use**: Give this guide to Claude Code when you notice accumulated old files, outdated documentation, or want to clean up the repository.

---

## Table of Contents

1. [When to Archive](#when-to-archive)
2. [What to Archive](#what-to-archive)
3. [What NOT to Archive](#what-not-to-archive)
4. [Archival Process](#archival-process)
5. [Archive Structure](#archive-structure)
6. [Documenting Archived Files](#documenting-archived-files)
7. [Examples](#examples)
8. [Quick Reference Commands](#quick-reference-commands)

---

## When to Archive

Archive files when ANY of these conditions are met:

### ✅ Documentation is Superseded
- New documentation replaces old structure
- Project vision/strategy changes
- Technology stack changes
- File uses outdated terminology (e.g., "supply chain" → "omni-api")

### ✅ Development Phase Shifts
- Moving from experimental to production code
- Changing development infrastructure (e.g., old checkpoints → new checkpoints)
- Adopting new best practices (e.g., adopting Anthropic Claude Code practices)

### ✅ Scripts/Tools Become Redundant
- Ad-hoc test scripts replaced by proper test suite
- Utility scripts replaced by npm scripts
- One-time setup scripts that have already been run

### ✅ Files Are Historical Reference Only
- Old implementation attempts
- Design documents from discarded approaches
- Session notes from completed work
- Progress tracking files superseded by new systems

### ✅ Repository Feels Cluttered
- Root directory has 15+ files
- docs/ directory has files at multiple levels without organization
- Unclear which files are current vs historical
- New contributors can't easily find current documentation

---

## What to Archive

### Documentation Files

**Archive if:**
- ❌ References archived files or broken links
- ❌ Uses outdated project terminology
- ❌ Describes superseded architecture
- ❌ Replaced by newer, better-organized docs
- ❌ Pre-dates major reorganization (check file dates)
- ❌ Lives in wrong location (e.g., root when should be in docs/)

**Examples:**
```
✅ Archive: QUICK_START_CLAUDE_CODE.md → replaced by QUICK_START.md
✅ Archive: PROJECT_STATUS.md → replaced by .claude-code/PROGRESS.md
✅ Archive: docs/DESIGN.md → replaced by docs/architecture/
✅ Archive: SESSION_SUMMARY.md → old session notes
```

### Scripts and Test Files

**Archive if:**
- ❌ Ad-hoc test scripts (test-*.js in root)
- ❌ One-time utility scripts (already executed)
- ❌ Scripts replaced by npm commands
- ❌ Experimental scripts for features now implemented
- ❌ Scripts in wrong location (should be in tests/)

**Examples:**
```
✅ Archive: test-direct.js → ad-hoc script, use tests/
✅ Archive: refresh-tools.sh → replaced by npm run build
✅ Archive: create-omni-agent-project.sh → one-time setup, already run
```

### Configuration and Data Files

**Archive if:**
- ❌ Old configuration formats
- ❌ Example/template files after real ones exist
- ❌ Progress tracking files (JSON) replaced by markdown
- ❌ Development-phase-specific configs no longer needed

**Examples:**
```
✅ Archive: IMPLEMENTATION_PROGRESS.json → replaced by .claude-code/PROGRESS.md
✅ Archive: checkpoints/ → replaced by .claude-code/checkpoints/
```

### Checkpoint and Progress Files

**Archive if:**
- ❌ Old checkpoint system replaced by new one
- ❌ Checkpoints for completed phases (keep for reference)
- ❌ Progress tracking in outdated format
- ❌ Session logs older than 30 days (optional, keep if valuable)

**Examples:**
```
✅ Archive: checkpoints/1.1-project-setup.md → old format
✅ Archive: checkpoints/5.7-interpretation-helper.md → task completed
```

---

## What NOT to Archive

### ⚠️ Never Archive These

**Active Development Files:**
- ❌ Current CLAUDE.md
- ❌ Current QUICK_START.md
- ❌ Current README.md
- ❌ .claude-code/CHECKPOINT.md (current status)
- ❌ .claude-code/PROGRESS.md (active dashboard)
- ❌ Active checkpoints in .claude-code/checkpoints/

**Essential Project Files:**
- ❌ package.json, tsconfig.json, jest.config.js
- ❌ .gitignore, .env.example
- ❌ LICENSE, .npmignore

**Core Documentation:**
- ❌ docs/INDEX.md (documentation map)
- ❌ docs/architecture/ (unless superseded)
- ❌ docs/development/ (current guides)
- ❌ docs/features/ (active feature specs)

**Source Code:**
- ❌ src/ directory
- ❌ tests/ directory (proper test suite)
- ❌ config/ directory (active configs)

**Infrastructure:**
- ❌ .vscode/ (active workspace settings)
- ❌ .github/ (CI/CD workflows)
- ❌ Docker files if in use

### ⚠️ Ask Before Archiving

**Uncertain Files:**
- ⚠️ Files modified in last 7 days
- ⚠️ Files referenced by active code
- ⚠️ Knowledge base files (knowledge/)
- ⚠️ Data files (data/, cache/)
- ⚠️ Any file you're unsure about

**Process:**
```bash
# Check when file was last modified
ls -la filename.md

# Check if file is referenced in code
grep -r "filename.md" src/ docs/

# Check git history
git log --follow -- filename.md
```

---

## Archival Process

### Step 1: Identify Files to Archive

**Manual Review:**
```bash
# List root-level markdown files
ls -la *.md

# List old docs in docs/
ls -la docs/*.md

# List test scripts in root
ls -la test-*.js *.sh

# List old progress files
ls -la *PROGRESS* *STATUS* *SUMMARY*
```

**Check File Dates:**
```bash
# Files older than reorganization date (Oct 23, 2025)
find . -maxdepth 1 -name "*.md" -type f -not -newer README.md

# Find old checkpoints
find checkpoints/ -type f 2>/dev/null
```

**Check Git Status:**
```bash
# Untracked files that might be old
git status --short | grep "^??"
```

### Step 2: Create Archive Structure

```bash
# Create archive directories if they don't exist
mkdir -p archive/old-docs
mkdir -p archive/old-scripts
mkdir -p archive/old-checkpoints
mkdir -p archive/old-configs
```

### Step 3: Move Files to Archive

**Using git mv (preserves history):**
```bash
# Archive documentation
git mv OLD_DOC.md archive/old-docs/

# Archive scripts
git mv old-script.js archive/old-scripts/

# Archive entire directories
mv old_checkpoints/ archive/old-checkpoints/
git rm -r old_checkpoints/
git add archive/old-checkpoints/
```

**Batch Operations:**
```bash
# Archive multiple docs at once
git mv DOC1.md DOC2.md DOC3.md archive/old-docs/

# Archive all test scripts
git mv test-*.js archive/old-scripts/
```

### Step 4: Document in archive/README.md

**Read existing archive README:**
```bash
cat archive/README.md
```

**Update archive/README.md** with new entries (see template below).

### Step 5: Commit Changes

**Create descriptive commit:**
```bash
git add -A
git status  # Review what's being committed

git commit -m "chore: archive [category] files

Archive [N] [category] files that are [reason]:

Archived Files:
- FILE1.md → [what replaced it]
- FILE2.js → [why archived]
- FILE3/ → [explanation]

Updated archive/README.md to document all archived files.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude <noreply@anthropic.com>
"
```

**Commit Message Templates:**

For documentation:
```
chore: archive old pre-[event] documentation

Archive N documentation files from [location] that pre-date [event/date]:

[List of files with explanations]

Updated archive/README.md to document these files.
```

For scripts:
```
chore: archive old utility scripts

Archive N scripts replaced by [new approach]:

[List of files with explanations]

Removed now-empty scripts/ directory.
```

For mixed:
```
chore: archive pre-[phase] infrastructure files

Archive files from [phase] that are now superseded:

Old Documentation:
- [files]

Old Scripts:
- [files]

Old Checkpoints:
- [files]

Created archive/README.md documenting all archived files.
```

---

## Archive Structure

### Standard Directory Layout

```
archive/
├── README.md ⭐                    # Complete archive documentation
│
├── old-docs/                      # Archived documentation
│   ├── DESIGN.md
│   ├── API.md
│   ├── QUICK_START_CLAUDE_CODE.md
│   └── ... (all old docs)
│
├── old-scripts/                   # Archived scripts and tests
│   ├── test-direct.js
│   ├── test-graphql.js
│   ├── refresh-tools.sh
│   └── ... (all old scripts)
│
├── old-checkpoints/               # Archived checkpoint systems
│   └── checkpoints/
│       ├── 1.1-project-setup.md
│       └── ... (old checkpoints)
│
├── old-configs/                   # Archived configurations
│   ├── old-services.json
│   └── ... (old configs)
│
└── phase-[N]/                     # Phase-specific archives (optional)
    ├── README.md
    └── ... (files from completed phase)
```

### When to Create New Categories

Create new archive subdirectory when:
- ✅ Archiving 5+ files of same type
- ✅ Files are logically grouped (e.g., "old-Phase-2-experiments")
- ✅ Different reason for archival (e.g., "deprecated-features")

Examples:
```
archive/
├── old-docs/
├── old-scripts/
├── experimental-features/         # Features tried but not adopted
├── phase-1-artifacts/             # Phase 1 completion artifacts
└── migration-2024-to-2025/        # Major migration files
```

---

## Documenting Archived Files

### archive/README.md Template

```markdown
# Archive: [Category] Files

This archive contains [description] from [timeframe/phase].

## Why These Were Archived

On [DATE], we [event that triggered archival, e.g., "reorganized documentation structure"].

The archived files served their purpose but are now redundant because:
- [Reason 1]
- [Reason 2]

---

## [Category Name] (`subdirectory/`)

### FILE_NAME.md
**Superseded by**: [new_file.md](../new_file.md)
**Why archived**: [Brief explanation]
**Date archived**: YYYY-MM-DD

### ANOTHER_FILE.js
**Superseded by**: [replacement approach]
**Why archived**: [Brief explanation]
**Date archived**: YYYY-MM-DD

---

## Historical Value

These files are preserved for historical reference and contain valuable context about:
- [Value point 1]
- [Value point 2]

**Do not delete** - they may be useful for understanding project history.

---

## Current Active Files

For current documentation, see:
1. [README.md](../README.md)
2. [CLAUDE.md](../CLAUDE.md)
3. [docs/INDEX.md](../docs/INDEX.md)

---

**Archived**: [DATE]
**By**: Claude Code following [guide reference]
```

### Documentation Fields

**Always Include:**
- ✅ File name
- ✅ What superseded it (with link)
- ✅ Why archived (1-2 sentences)

**Optionally Include:**
- Date archived (if tracking multiple archival events)
- Original purpose (if not obvious)
- Notable content (if contains unique insights)
- Migration notes (if replacement needs manual steps)

---

## Examples

### Example 1: Archiving Old Documentation

**Scenario**: docs/ directory has 15 old files from before reorganization.

**Process:**
```bash
# 1. Identify old files
ls -la docs/*.md | grep "Oct 21"  # Files from before Oct 23 reorg

# 2. Create archive structure
mkdir -p archive/old-docs

# 3. Move files
git mv docs/API.md docs/DESIGN.md docs/EXAMPLES.md archive/old-docs/

# 4. Update archive/README.md
# (Add entries for each file)

# 5. Commit
git add -A
git commit -m "chore: archive old pre-reorganization documentation

Archive 13 documentation files from docs/ root that pre-date the
October 23 reorganization into architecture/development/features:

Old Documentation Files:
- API.md → replaced by tool descriptions in source
- DESIGN.md → replaced by docs/architecture/
- EXAMPLES.md → replaced by docs/examples/
[... etc ...]

Updated archive/README.md with detailed explanations.

docs/ directory now contains only organized subdirectories.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude <noreply@anthropic.com>
"
```

### Example 2: Archiving Test Scripts

**Scenario**: Root directory has 8 ad-hoc test-*.js scripts.

**Process:**
```bash
# 1. List test scripts
ls -la test-*.js

# 2. Verify they're not referenced
grep -r "test-direct.js" src/ tests/  # Should be empty

# 3. Move to archive
git mv test-*.js archive/old-scripts/

# 4. Document
# (Update archive/README.md)

# 5. Commit
git commit -m "chore: archive ad-hoc test scripts

Archive 8 test scripts replaced by proper Jest test suite:

- test-direct.js
- test-graphql.js
- test-introspection.js
[... etc ...]

All functionality now covered by tests/ directory with proper
test organization.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude <noreply@anthropic.com>
"
```

### Example 3: Archiving After Major Refactor

**Scenario**: Adopted new Claude Code infrastructure, old files no longer needed.

**Process:**
```bash
# 1. Identify superseded files
# Old: PROJECT_STATUS.md
# New: .claude-code/PROGRESS.md

# 2. Create comprehensive archive
mkdir -p archive/old-docs archive/old-scripts archive/old-checkpoints

# 3. Move files by category
git mv PROJECT_STATUS.md SESSION_SUMMARY.md archive/old-docs/
git mv test-*.js archive/old-scripts/
mv checkpoints/ archive/old-checkpoints/

# 4. Create detailed archive/README.md
cat > archive/README.md << 'EOF'
# Archive: Pre-Claude Code Infrastructure Files

[Complete documentation as shown in template]
EOF

# 5. Commit all at once
git add -A
git commit -m "chore: archive pre-Claude Code infrastructure files

Archive files from earlier development iterations superseded by
bulletproof Claude Code infrastructure implemented October 23, 2025.

Old Documentation (7 files):
- PROJECT_STATUS.md → .claude-code/PROGRESS.md
- SESSION_SUMMARY.md → .claude-code/sessions/
[...]

Old Scripts (11 files):
- test-*.js → tests/ directory
[...]

Old Checkpoints (26 files):
- checkpoints/ → .claude-code/checkpoints/
[...]

Created archive/README.md documenting all archived files with
detailed explanations and replacement information.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude <noreply@anthropic.com>
"
```

### Example 4: README.md Archive Entry

**Adding to existing archive/README.md:**

```markdown
## Old Documentation (`old-docs/`)

[... existing entries ...]

### API_REFERENCE_v1.md
**Superseded by**: [docs/api/](../docs/api/) directory structure
**Why archived**: Monolithic API reference split into per-tool documentation for better maintainability
**Date archived**: 2025-10-25
**Notes**: Contains valuable examples - reference when documenting similar tools

### DEPLOYMENT_GUIDE_OLD.md
**Superseded by**: [docs/deployment/](../docs/deployment/)
**Why archived**: Old deployment guide for Docker; now using Kubernetes
**Date archived**: 2025-10-25
**Migration needed**: If reverting to Docker, review this file
```

---

## Quick Reference Commands

### Identify Candidates for Archival

```bash
# Root-level markdown files (may be old docs)
ls -la *.md

# Old test scripts in root
ls -la test-*.js *.sh

# Files older than 30 days
find . -maxdepth 1 -type f -mtime +30

# Files with "old", "temp", "backup" in name
find . -name "*old*" -o -name "*temp*" -o -name "*backup*" -o -name "*-v1*"

# Check git status for untracked files
git status --short | grep "^??"
```

### Create Archive Structure

```bash
# Standard structure
mkdir -p archive/{old-docs,old-scripts,old-checkpoints,old-configs}

# Check current structure
tree -L 2 archive/  # or: ls -R archive/
```

### Archive Files

```bash
# Single file
git mv OLD_FILE.md archive/old-docs/

# Multiple files same destination
git mv FILE1.md FILE2.md FILE3.md archive/old-docs/

# Pattern matching
git mv test-*.js archive/old-scripts/

# Entire directory (preserve in git history)
mv old_dir/ archive/
git rm -r old_dir/
git add archive/old_dir/
```

### Update Documentation

```bash
# Edit archive README
nano archive/README.md  # or: code archive/README.md

# Template for new entry
cat >> archive/README.md << 'EOF'

### NEW_FILE.md
**Superseded by**: [replacement.md](../replacement.md)
**Why archived**: Brief explanation
**Date archived**: $(date +%Y-%m-%d)
EOF
```

### Commit Archival

```bash
# Stage everything
git add -A

# Review what's being archived
git status

# Commit with detailed message
git commit -m "chore: archive [category]

Archive N files that are [reason]:

[List files with brief explanations]

Updated archive/README.md.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude <noreply@anthropic.com>
"
```

### Verify Clean State

```bash
# Working tree should be clean
git status

# Root directory should be uncluttered
ls -F

# Check archive is documented
cat archive/README.md | grep -A 2 "FILE_YOU_ARCHIVED"
```

---

## Tips for Claude Code Sessions

### Starting an Archival Session

**Give Claude Code this prompt:**

```
I'd like to clean up the repository by archiving old files.

Context:
- Read: docs/development/ARCHIVAL_GUIDE.md
- Project: [omni-api-mcp | omni-agent]

Task:
1. Identify files that should be archived using criteria from guide
2. Show me the list for approval
3. Execute archival following the process in guide
4. Update archive/README.md
5. Commit changes with descriptive message

Please start by listing candidates for archival with reasons.
```

### During Development

**Periodic cleanup (every 2-4 weeks):**
```
Review repository for files to archive following ARCHIVAL_GUIDE.md:
- Old documentation not referenced in docs/INDEX.md
- Test scripts in root directory
- Files using outdated terminology
- Completed checkpoint files

List candidates with reasons before archiving.
```

### After Major Changes

**After reorganization:**
```
We just completed [reorganization/refactor/phase].

Follow ARCHIVAL_GUIDE.md to:
1. Archive superseded files from old structure
2. Create comprehensive archive/README.md section
3. Commit with detailed explanation

Old structure: [description]
New structure: [description]
```

### Emergency Cleanup

**Repository feels cluttered:**
```
Repository is cluttered. Perform aggressive cleanup:

1. Read: docs/development/ARCHIVAL_GUIDE.md
2. List all root-level files (exclude CLAUDE.md, README.md, QUICK_START.md, package.json)
3. Categorize: Keep, Archive, Delete (empty/temp files only)
4. Execute archival for "Archive" category
5. Ask permission before deleting anything

Show me the categorization before proceeding.
```

---

## Checklist for Archival

Use this checklist for each archival session:

```
Archival Checklist

Before Archiving:
[ ] Identified files to archive with clear reasons
[ ] Verified files are not referenced by active code
[ ] Checked file modification dates
[ ] Confirmed replacements exist (if applicable)
[ ] User approved list of files to archive

During Archiving:
[ ] Created/verified archive directory structure
[ ] Used `git mv` to preserve file history
[ ] Moved files to appropriate archive subdirectories
[ ] Removed empty directories if applicable

Documentation:
[ ] Updated archive/README.md with all archived files
[ ] Included "Superseded by" information
[ ] Included "Why archived" explanations
[ ] Added date archived (if tracking multiple events)

Committing:
[ ] Staged all changes with `git add -A`
[ ] Reviewed changes with `git status`
[ ] Created descriptive commit message
[ ] Included Claude Code attribution
[ ] Verified working tree clean after commit

Verification:
[ ] Root directory is uncluttered
[ ] docs/ structure is clean and organized
[ ] All active files are easily identifiable
[ ] archive/README.md is comprehensive
[ ] No broken links in active documentation
```

---

## Troubleshooting

### "Should I archive this file?"

**Decision Tree:**

1. **Is it referenced by active code/docs?**
   - YES → Don't archive (or update references first)
   - NO → Continue to #2

2. **Is it part of current infrastructure?**
   - YES → Don't archive
   - NO → Continue to #3

3. **Does it use outdated terminology/structure?**
   - YES → Archive
   - NO → Continue to #4

4. **Has it been superseded by newer file?**
   - YES → Archive
   - NO → Continue to #5

5. **Is it older than last major reorganization?**
   - YES → Probably archive (check with user)
   - NO → Probably keep

### "I archived something I shouldn't have"

```bash
# Restore from last commit
git log --oneline -5  # Find commit hash before archival
git show HASH:path/to/file.md > file.md
git add file.md

# Or revert entire commit
git revert COMMIT_HASH
```

### "Archive is getting too large"

- ✅ This is normal and expected
- ✅ Git handles this efficiently
- ❌ Don't delete archive files
- ✅ Consider creating phase-specific subdirectories
- ✅ Document clearly so files can be found

### "User wants to reference archived file"

```bash
# Archived files are in git history
git log --all --full-history -- path/to/archived/file.md

# View archived file
cat archive/old-docs/FILE.md

# Link to archived file in current docs
[Old Design Doc](../archive/old-docs/DESIGN.md) (archived, for reference)
```

---

## Maintenance

### Monthly Archive Review

**Every 30 days, review:**

```bash
# Files modified >30 days ago in root
find . -maxdepth 1 -type f -mtime +30

# Old documentation in docs/
find docs/ -name "*.md" -mtime +60

# Root-level clutter
ls -F | wc -l  # Should be <20 items
```

### After Each Phase

**When completing development phase:**

1. Archive phase-specific checkpoints
2. Archive experimental code/docs
3. Update archive/README.md with phase section
4. Clean up root directory
5. Verify docs/INDEX.md is current

---

**Last Updated**: 2025-10-23
**Applies To**: omni-api-mcp, omni-agent
**Version**: 1.0
