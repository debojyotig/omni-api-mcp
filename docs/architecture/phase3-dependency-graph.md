# Phase 3: Generic Investigation Framework - Dependency Graph

**Last Updated**: 2025-10-28
**Version**: 1.0

## Overview

This document visualizes the dependencies between all Phase 3 workstreams across both omni-api-mcp and omni-agent projects. Understanding these dependencies is critical for parallel development and efficient timeline planning.

## Complete Dependency Graph

```
┌─────────────────────────────────────────────────────────────────────┐
│                     Phase 3: Generic Investigation Framework        │
│                                                                      │
│  Backend (omni-api-mcp)              Frontend (omni-agent)          │
└─────────────────────────────────────────────────────────────────────┘

┌───────────────────────────────────────────────────────────────────┐
│ WS1: Dataset Discovery                                            │
│ Duration: 1 week                                                  │
│ Dependencies: None                                                │
│ Status: ⏳ Ready to Start                                         │
└────────────┬──────────────────────────────────────────────────────┘
             │
             ├──────────────────────────┐
             │                          │
             ▼                          ▼
┌────────────────────────┐   ┌─────────────────────────┐
│ WS2: Query Builder     │   │ WS3: Templates          │
│ Duration: 2 weeks      │   │ Duration: 2 weeks       │
│ Dependencies: WS1      │   │ Dependencies: WS1, WS2  │
│ Status: ⏳ Blocked     │   │ Status: ⏳ Blocked      │
└────────┬───────────────┘   └────────┬────────────────┘
         │                            │
         │                            │
         ├────────────────────────────┘
         │
         ▼
┌────────────────────────────────────────────────────────────────┐
│ WS4: Enhanced Correlation                                       │
│ Duration: 2 weeks                                               │
│ Dependencies: WS1 (data model info)                            │
│ Status: ⏳ Blocked                                              │
└────────────┬───────────────────────────────────────────────────┘
             │
             │
             │    ┌─────────────────────────────────────┐
             │    │ WS7-A: Investigation UI (Mock)      │
             │    │ Duration: 1 week                    │
             │    │ Dependencies: None                  │
             │    │ Status: ✅ Ready to Start NOW      │
             │    │ Parallel: Can run in parallel      │
             │    └──────────────┬──────────────────────┘
             │                   │
             ├───────────────────┤
             │                   │
             ▼                   ▼
┌─────────────────────────┐   ┌────────────────────────────────────┐
│ WS5: Orchestrator       │   │                                    │
│ Duration: 2 weeks       │   │  UI mockups ready                  │
│ Dependencies: WS1-WS3   │   │  (waiting for backend)             │
│ Status: ⏳ Blocked      │   │                                    │
└────────┬────────────────┘   └────────────────────────────────────┘
         │
         │
         ├────────────────┐
         │                │
         ▼                ▼
┌────────────────────┐   ┌────────────────────────────────────────┐
│ WS6: Synthesis     │   │ WS7-B: Investigation Integration       │
│ Duration: 1 week   │   │ Duration: 3-4 days                     │
│ Dependencies:      │   │ Dependencies: WS3, WS4, WS5, WS6, WS7-A│
│ - WS4 (Correlation)│   │ Status: ⏳ Blocked (needs all deps)    │
│ - WS5 (Orchestrator│   └────────────────────────────────────────┘
│ Status: ⏳ Blocked │
└────────────────────┘

┌───────────────────────────────────────────────────────────────────┐
│ WS8: SME System (FUTURE - Phase 4)                                │
│ Duration: 3 weeks                                                 │
│ Dependencies: WS1, WS2, WS4                                       │
│ Status: ⏳ Deferred (Optional optimization)                       │
│ Build only if: Monthly costs > $100, 40% query similarity        │
└───────────────────────────────────────────────────────────────────┘
```

## Critical Path Analysis

### Critical Path (Longest Sequence)

```
WS1 (1w) → WS2 (2w) → WS3 (2w) → WS5 (2w) → WS6 (1w) → WS7-B (4d) = 8.6 weeks
```

**Critical Path Workstreams**:
1. WS1: Dataset Discovery (foundation)
2. WS2: Query Builder (depends on WS1)
3. WS3: Investigation Templates (depends on WS1, WS2)
4. WS5: Investigation Orchestrator (depends on WS1-WS3)
5. WS6: Correlation Synthesis (depends on WS4, WS5)
6. WS7-B: Investigation Integration (depends on WS3-WS6, WS7-A)

**Total Duration**: 8.6 weeks (60 days)

### Parallel Paths

#### Path 1: Backend Intelligence (omni-api-mcp)
```
WS1 (1w) → WS2 (2w) → WS3 (2w) → WS6 (1w) = 6 weeks
```

#### Path 2: Correlation Engine (omni-api-mcp)
```
WS1 (1w) → WS4 (2w) = 3 weeks (can run in parallel with WS2-WS3)
```

#### Path 3: Frontend UI (omni-agent)
```
WS7-A (1w) → Wait for backend → WS7-B (4d) = 1.6 weeks (+ waiting time)
```

**Optimization**: Start WS7-A immediately (no dependencies), while WS1-WS6 run in parallel on backend.

## Workstream Details by Project

### omni-api-mcp Workstreams

| WS | Name | Duration | Dependencies | Can Start When |
|----|------|----------|--------------|----------------|
| WS1 | Dataset Discovery | 1 week | None | **NOW** |
| WS2 | Query Builder | 2 weeks | WS1 | After WS1 complete |
| WS3 | Investigation Templates | 2 weeks | WS1, WS2 | After WS1, WS2 complete |
| WS4 | Enhanced Correlation | 2 weeks | WS1 | After WS1 complete (parallel with WS2-WS3) |
| WS8 | SME System | 3 weeks | WS1, WS2, WS4 | After Phase 3 complete (optional) |

**Total omni-api-mcp Duration**: 7 weeks (with parallelization)

### omni-agent Workstreams

| WS | Name | Duration | Dependencies | Can Start When |
|----|------|----------|--------------|----------------|
| WS5 | Investigation Orchestrator | 2 weeks | WS1, WS2, WS3 | After WS1-WS3 complete |
| WS6 | Correlation Synthesis | 1 week | WS4, WS5 | After WS4, WS5 complete |
| WS7-A | Investigation UI (Mock) | 1 week | None | **NOW** |
| WS7-B | Investigation Integration | 3-4 days | WS3-WS6, WS7-A | After all WS complete |

**Total omni-agent Duration**: 3.6 weeks (excluding waiting for backend)

## Parallel Development Strategy

### Recommended Timeline (Optimal Parallelization)

**Week 1**:
- **omni-api-mcp**: Start WS1 (Dataset Discovery)
- **omni-agent**: **Start WS7-A** (Investigation UI with Mock Data)

**Week 2-3**:
- **omni-api-mcp**: WS2 (Query Builder) - depends on WS1
- **omni-api-mcp**: WS4 (Enhanced Correlation) - parallel to WS2
- **omni-agent**: WS7-A continues (if needed) or complete

**Week 4-5**:
- **omni-api-mcp**: WS3 (Investigation Templates) - depends on WS1, WS2
- **omni-api-mcp**: WS4 continues (if needed) or complete

**Week 6-7**:
- **omni-agent**: WS5 (Investigation Orchestrator) - depends on WS1-WS3 complete

**Week 8**:
- **omni-agent**: WS6 (Correlation Synthesis) - depends on WS4, WS5

**Week 8 + 3-4 days**:
- **omni-agent**: WS7-B (Investigation Integration) - final integration

**Total Parallelized Duration**: 8.6 weeks (vs. 10+ weeks sequential)

**Time Saved**: 1.4+ weeks through parallel development

## Dependency Breakdown

### WS1: Dataset Discovery (Foundation)
**Blocks**:
- WS2 (needs service catalog)
- WS3 (needs service capabilities)
- WS4 (needs data model info)
- WS5 (needs dataset discovery tool)

**Blocking Impact**: High (blocks 5 workstreams)

### WS2: Query Builder
**Blocks**:
- WS3 (templates need query builder)
- WS5 (orchestrator needs query builder)

**Blocking Impact**: Medium (blocks 2 workstreams)

### WS3: Investigation Templates
**Blocks**:
- WS5 (orchestrator executes templates)
- WS7-B (UI shows template status)

**Blocking Impact**: Medium (blocks 2 workstreams)

### WS4: Enhanced Correlation
**Blocks**:
- WS6 (synthesis uses correlation results)
- WS7-B (UI displays correlation findings)

**Blocking Impact**: Medium (blocks 2 workstreams)

### WS5: Investigation Orchestrator
**Blocks**:
- WS6 (synthesis needs investigation state)
- WS7-B (UI displays orchestrator data)

**Blocking Impact**: High (blocks 2 critical workstreams)

### WS6: Correlation Synthesis
**Blocks**:
- WS7-B (UI displays findings)

**Blocking Impact**: Low (blocks 1 workstream)

### WS7-A: Investigation UI (Mock)
**Blocks**:
- WS7-B (integration needs UI components)

**Blocking Impact**: Low (blocks 1 workstream)

**Key Advantage**: **No dependencies** - can start immediately

## Data Flow Dependencies

### Evidence Collection Flow
```
User Query
    ↓
WS5: Orchestrator (determines which services to query)
    ↓
WS1: Dataset Discovery (finds available services)
    ↓
WS2: Query Builder (translates intent → service query)
    ↓
WS3: Template Executor (optional - executes workflow)
    ↓
omni-api-mcp: call_rest_api / call_graphql
    ↓
WS5: Evidence stored in Investigation State
    ↓
WS7-B: Evidence displayed in EvidenceTab
```

### Finding Generation Flow
```
Evidence Chain (from WS5)
    ↓
WS4: Enhanced Correlation (detects patterns, time-windows, causality)
    ↓
WS6: Correlation Synthesis (LLM synthesizes findings)
    ↓
WS5: Findings stored in Investigation State
    ↓
WS7-B: Findings displayed in FindingsTab
```

### Template Execution Flow
```
User: "Investigate API errors" (natural language)
    ↓
WS3: Template Matcher (matches to error-investigation template)
    ↓
WS3: Template Executor (executes 5-step workflow)
    ↓
  Step 1: WS2 Query Builder → call_rest_api (get errors)
  Step 2: WS2 Query Builder → call_rest_api (get deployments)
  Step 3: WS4 Correlation (correlate errors + deployments)
  Step 4: WS6 Synthesis (generate findings)
  Step 5: WS5 Store findings
    ↓
WS7-B: Display template progress + findings
```

## Integration Points

### omni-api-mcp → omni-agent

| omni-api-mcp Tool | omni-agent Consumer | Data Flow |
|------------------|---------------------|-----------|
| `discover_datasets` | WS5 Orchestrator | Service catalog → investigation planning |
| `build_query` | WS5 Orchestrator | Natural language → API calls |
| `execute_template` | WS5 Orchestrator | Template workflow → evidence chain |
| `summarize_multi_api_results` | WS6 Synthesis | Evidence → correlation → findings |
| `validate_query` | WS5 Orchestrator (optional) | Query validation before execution |
| `suggest_query` | WS5 Orchestrator (optional) | Query suggestions for user |

### Event Bus Integration (WS7-B)

```typescript
// Event flow: WS5 Orchestrator → Investigation Store → UI Components

eventBus.emit('investigation:evidence', evidence)
    → InvestigationStore.updateEvidence()
        → EvidenceTab re-renders

eventBus.emit('investigation:finding', finding)
    → InvestigationStore.addFinding()
        → FindingsTab re-renders

eventBus.emit('investigation:timeline', event)
    → InvestigationStore.addTimelineEvent()
        → TimelineTab re-renders

eventBus.emit('template:stepComplete', step)
    → TemplateExecutionStatus updates
        → InvestigationPanel re-renders
```

## Risk Assessment

### High Risk Dependencies

1. **WS1 → Everything** (5 workstreams blocked)
   - **Risk**: Delays in WS1 cascade to entire Phase 3
   - **Mitigation**: Start WS1 immediately, highest priority
   - **Impact**: 8.6 week timeline extends by WS1 delay

2. **WS5 → WS6, WS7-B** (2 workstreams blocked)
   - **Risk**: WS5 delays block final integration
   - **Mitigation**: Start WS7-A in parallel, reduce integration time
   - **Impact**: 3.6 week delay if WS5 blocks

### Medium Risk Dependencies

3. **WS3 → WS5, WS7-B** (2 workstreams blocked)
   - **Risk**: Template system delays block orchestrator
   - **Mitigation**: WS5 can work with manual workflows initially
   - **Impact**: 2 week delay

4. **WS4 → WS6, WS7-B** (2 workstreams blocked)
   - **Risk**: Correlation engine delays block synthesis
   - **Mitigation**: WS6 can show basic findings without correlation
   - **Impact**: 2 week delay

### Low Risk Dependencies

5. **WS7-A → WS7-B** (1 workstream blocked)
   - **Risk**: UI components delay final integration
   - **Mitigation**: Start WS7-A immediately (no dependencies)
   - **Impact**: 1 week delay (easily recoverable)

## Success Criteria

### Completion Criteria

All workstreams must meet these criteria before Phase 3 is considered complete:

**Technical Criteria**:
- [ ] All WS1-WS7-B checkpoint tasks completed
- [ ] All integration tests passing (>90% coverage)
- [ ] Performance targets met (see each checkpoint)
- [ ] No mock data remaining in WS7-B
- [ ] Event bus integration working end-to-end

**Functional Criteria**:
- [ ] User can start investigation with natural language
- [ ] Agent discovers services automatically (WS1)
- [ ] Agent builds queries from intent (WS2)
- [ ] Templates execute without planning (WS3)
- [ ] Correlations detected automatically (WS4)
- [ ] Evidence collected and tracked (WS5)
- [ ] Findings generated with confidence (WS6)
- [ ] UI displays real-time investigation progress (WS7-B)

**Quality Criteria**:
- [ ] Token efficiency: 10x improvement (50k → 5k tokens)
- [ ] Memory efficiency: 10x improvement (150MB → 15MB)
- [ ] Context efficiency: 10x improvement (100k → 10k tokens)
- [ ] Response time: < 100ms for UI updates
- [ ] Real-time latency: < 100ms event to UI

## Next Actions

### Immediate (This Week)

1. **omni-api-mcp**: Start WS1 (Dataset Discovery)
   ```bash
   cd omni-api-mcp
   git checkout -b feature/ws1-dataset-discovery
   # Read checkpoint: .claude-code/checkpoints/checkpoint-ws1-dataset-discovery.md
   ```

2. **omni-agent**: Start WS7-A (Investigation UI with Mock Data)
   ```bash
   cd omni-agent
   git checkout -b feature/ws7a-investigation-ui
   # Read checkpoint: .claude-code/checkpoints/checkpoint-ws7a-investigation-ui.md
   ```

**Parallel Development**: Both workstreams can run simultaneously

### Next Month (Weeks 2-5)

3. **omni-api-mcp**: WS2 (Query Builder) after WS1 complete
4. **omni-api-mcp**: WS4 (Enhanced Correlation) after WS1 complete (parallel with WS2)
5. **omni-api-mcp**: WS3 (Investigation Templates) after WS1, WS2 complete

### Next Month+ (Weeks 6-9)

6. **omni-agent**: WS5 (Investigation Orchestrator) after WS1-WS3 complete
7. **omni-agent**: WS6 (Correlation Synthesis) after WS4, WS5 complete
8. **omni-agent**: WS7-B (Investigation Integration) after WS3-WS6, WS7-A complete

### Future (Optional)

9. **omni-api-mcp**: WS8 (SME System) - Only if ROI justifies (see WS8-SME-OPTIMIZATION-VISION.md)

## References

- **Checkpoint Files**:
  - omni-api-mcp: `.claude-code/checkpoints/checkpoint-ws*.md`
  - omni-agent: `.claude-code/checkpoints/checkpoint-ws*.md`

- **Progress Tracking**:
  - omni-api-mcp: `.claude-code/PROGRESS.md`
  - omni-agent: `.claude-code/PROGRESS.md`

- **Current Status**:
  - omni-api-mcp: `.claude-code/CHECKPOINT.md`
  - omni-agent: `.claude-code/CHECKPOINT.md`

- **Strategic Vision**:
  - omni-api-mcp: `docs/design/WS8-SME-OPTIMIZATION-VISION.md`

---

**Version History**:
- 1.0 (2025-10-28): Initial dependency graph created
