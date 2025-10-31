# ⚠️ CHECKPOINT RELOCATED TO omni-ai PROJECT

**Date**: 2025-10-30
**Status**: This workstream has been moved to a new project
**New Location**: `~/code/omni-ai/.claude-code/checkpoints/checkpoint-ws4-agents-workflows.md`

## Architectural Decision

**WS3 (Investigation Templates) has been relocated** from omni-api-mcp to omni-ai.

**Reason**: Investigation templates are **workflow orchestration** (not primitive MCP tools). They execute multi-step investigations, manage state, make decisions, and synthesize findings - all of which belong in the application layer, not the MCP server.

**New Architecture**:
- **omni-api-mcp** (this project): Provides primitive MCP tools
  - `discover_datasets` - Service catalog
  - `build_query` - Natural language → API query
  - `call_rest_api`, `call_graphql` - API execution
  - `summarize_multi_api_results` - Data correlation
- **omni-ai** (new project): Agent orchestration using Mastra framework
  - Agents: DataDog Champion, API Correlator, Smart Agent
  - Workflows: DataDog Investigation, Multi-API Correlation
  - Integration: Consumes omni-api-mcp tools via MCP protocol

**See**: `~/code/omni-ai/CLAUDE.md` for complete architecture and implementation plan

**Mastra Framework**: Investigation workflows will be implemented using Mastra's `createWorkflow()` with conditional/parallel execution, state management, and LLM integration.

**Reference**: fromolive.com - Example of production app built with Mastra

---

# Original Checkpoint Documentation (Preserved for Reference)

# Checkpoint WS3: Investigation Templates

**Project**: omni-api-mcp (DEPRECATED - moved to omni-ai)
**Duration**: 2 weeks
**Priority**: High
**Dependencies**: WS1 (Dataset Discovery), WS2 (Query Builder)

## Overview

Implement pre-defined investigation templates that encode expert workflows for common investigation scenarios. Templates eliminate planning tokens and provide faster, more accurate investigations by following proven workflows.

## Goals

1. Create template system for reusable investigation workflows
2. Implement 5 core investigation templates
3. Add template executor for zero-planning execution
4. Enable template customization and composition
5. Support template discovery and recommendations

## Tasks

### Task 1: Design Template System

**File**: `src/templates/template-system.ts` (new)

**Implementation**:
```typescript
interface InvestigationTemplate {
  id: string                        // "error-investigation"
  name: string                      // "Error Investigation Workflow"
  description: string
  category: 'debugging' | 'planning' | 'monitoring' | 'analysis'

  // Template metadata
  metadata: {
    estimatedDuration: string       // "2-5 minutes"
    complexity: 'simple' | 'moderate' | 'complex'
    requiredServices: string[]      // ["datadog", "github"]
    optionalServices: string[]      // ["slack"]
  }

  // Input parameters
  inputs: {
    name: string
    type: 'string' | 'number' | 'boolean' | 'object'
    description: string
    required: boolean
    default?: any
  }[]

  // Workflow steps
  steps: TemplateStep[]

  // Success criteria
  successCriteria?: {
    field: string
    condition: string
    value: any
  }[]
}

interface TemplateStep {
  id: string
  name: string
  description: string

  // Action type
  action: 'query' | 'correlate' | 'aggregate' | 'validate' | 'synthesize'

  // Action configuration
  config: {
    // Query action
    service?: string
    intent?: string                 // Natural language or template string
    useQueryBuilder?: boolean       // Use WS2 query builder

    // Correlation action
    correlationKey?: string
    timeWindow?: string

    // Conditional execution
    condition?: string              // JS expression (e.g., "prev.results.length > 0")
    skipIfFailed?: boolean
  }

  // Dependencies
  dependsOn?: string[]              // Step IDs this step depends on

  // Output
  outputAs?: string                 // Variable name to store result
}

// Example template
const ERROR_INVESTIGATION: InvestigationTemplate = {
  id: 'error-investigation',
  name: 'Error Investigation Workflow',
  description: 'Systematic investigation of production errors',
  category: 'debugging',

  metadata: {
    estimatedDuration: '2-5 minutes',
    complexity: 'moderate',
    requiredServices: ['datadog'],
    optionalServices: ['github']
  },

  inputs: [
    {
      name: 'errorType',
      type: 'string',
      description: 'HTTP status code or error type (e.g., "500", "timeout")',
      required: true
    },
    {
      name: 'service',
      type: 'string',
      description: 'Service name',
      required: true
    },
    {
      name: 'environment',
      type: 'string',
      description: 'Environment (production, staging, dev)',
      required: false,
      default: 'production'
    },
    {
      name: 'timeRange',
      type: 'string',
      description: 'Time range (e.g., "last 24 hours")',
      required: false,
      default: 'last 24 hours'
    }
  ],

  steps: [
    {
      id: 'step1',
      name: 'Find error occurrences',
      description: 'Query DataDog for error traces',
      action: 'query',
      config: {
        service: 'datadog',
        intent: 'Find {{errorType}} errors in {{service}} service {{environment}} environment in {{timeRange}}',
        useQueryBuilder: true
      },
      outputAs: 'errorTraces'
    },
    {
      id: 'step2',
      name: 'Aggregate error patterns',
      description: 'Group errors by endpoint and error message',
      action: 'aggregate',
      config: {
        correlationKey: 'endpoint'
      },
      dependsOn: ['step1'],
      outputAs: 'errorPatterns'
    },
    {
      id: 'step3',
      name: 'Find related deploys',
      description: 'Query GitHub for recent deployments',
      action: 'query',
      config: {
        service: 'github',
        intent: 'Find commits merged to main branch in {{timeRange}}',
        useQueryBuilder: true,
        condition: 'errorTraces.length > 10'  // Only if many errors
      },
      dependsOn: ['step1'],
      outputAs: 'recentDeploys'
    },
    {
      id: 'step4',
      name: 'Correlate errors with deploys',
      description: 'Check if errors started after deployment',
      action: 'correlate',
      config: {
        timeWindow: '30 minutes'
      },
      dependsOn: ['step2', 'step3'],
      outputAs: 'correlation'
    },
    {
      id: 'step5',
      name: 'Synthesize findings',
      description: 'Generate investigation summary',
      action: 'synthesize',
      config: {},
      dependsOn: ['step4'],
      outputAs: 'summary'
    }
  ],

  successCriteria: [
    {
      field: 'errorTraces.length',
      condition: '>',
      value: 0
    }
  ]
}
```

**Acceptance Criteria**:
- [ ] Template schema defined
- [ ] Template supports multi-step workflows
- [ ] Template supports conditional execution
- [ ] Template supports variable interpolation
- [ ] Template validates inputs

### Task 2: Implement Core Templates

**File**: `src/templates/library/` (new directory)

Create 5 core templates:

#### 1. Error Investigation
**File**: `error-investigation.ts`
- Find error occurrences
- Aggregate error patterns
- Find related deploys
- Correlate errors with deploys
- Synthesize findings

#### 2. Feature Planning
**File**: `feature-planning.ts`
```typescript
const FEATURE_PLANNING: InvestigationTemplate = {
  id: 'feature-planning',
  name: 'Feature Planning Workflow',
  description: 'Generate user stories and technical analysis for new features',
  category: 'planning',

  metadata: {
    estimatedDuration: '5-10 minutes',
    complexity: 'moderate',
    requiredServices: ['github'],
    optionalServices: []
  },

  inputs: [
    {
      name: 'featureName',
      type: 'string',
      description: 'Name of the feature to plan',
      required: true
    },
    {
      name: 'repositories',
      type: 'object',
      description: 'List of GitHub repositories to analyze',
      required: true
    }
  ],

  steps: [
    {
      id: 'step1',
      name: 'Scan existing implementations',
      description: 'Search for similar features in codebase',
      action: 'query',
      config: {
        service: 'github',
        intent: 'Search code for {{featureName}} in repositories {{repositories}}',
        useQueryBuilder: true
      },
      outputAs: 'existingCode'
    },
    {
      id: 'step2',
      name: 'Find related issues and PRs',
      description: 'Check if feature was previously discussed',
      action: 'query',
      config: {
        service: 'github',
        intent: 'Find issues and PRs mentioning {{featureName}}',
        useQueryBuilder: true
      },
      outputAs: 'discussions'
    },
    {
      id: 'step3',
      name: 'Extract technical patterns',
      description: 'Identify code patterns and dependencies',
      action: 'aggregate',
      config: {},
      dependsOn: ['step1'],
      outputAs: 'patterns'
    },
    {
      id: 'step4',
      name: 'Generate user stories',
      description: 'Draft user stories based on findings',
      action: 'synthesize',
      config: {},
      dependsOn: ['step2', 'step3'],
      outputAs: 'userStories'
    }
  ]
}
```

#### 3. Data Inconsistency Investigation
**File**: `data-inconsistency.ts`
- Query member data from primary API
- Query related data from secondary APIs
- Correlate data across services
- Identify inconsistencies
- Generate root cause analysis

#### 4. Performance Investigation
**File**: `performance-investigation.ts`
- Find slow requests
- Aggregate by endpoint
- Analyze database queries
- Check infrastructure metrics
- Synthesize bottleneck analysis

#### 5. Deployment Impact Analysis
**File**: `deployment-impact.ts`
- Find recent deployments
- Query error rates before/after deploy
- Query performance metrics before/after
- Correlate changes with metrics
- Generate impact report

**Acceptance Criteria**:
- [ ] All 5 templates implemented
- [ ] Each template has 4-6 steps
- [ ] Templates cover common use cases
- [ ] Templates tested with real data

### Task 3: Implement Template Executor

**File**: `src/templates/executor.ts` (new)

**Purpose**: Execute template workflows with zero planning

**Implementation**:
```typescript
export class TemplateExecutor {
  private queryBuilder: QueryBuilder
  private correlationEngine: CorrelationEngine

  /**
   * Execute investigation template
   */
  async execute(
    template: InvestigationTemplate,
    inputs: Record<string, any>,
    onProgress?: (step: TemplateStep, result: any) => void
  ): Promise<InvestigationResult> {
    // Validate inputs
    this.validateInputs(template, inputs)

    const context: Record<string, any> = { ...inputs }
    const results: Record<string, any> = {}

    // Execute steps in dependency order
    const executionPlan = this.buildExecutionPlan(template.steps)

    for (const step of executionPlan) {
      try {
        // Check condition
        if (step.config.condition && !this.evaluateCondition(step.config.condition, context)) {
          console.log(`⏭️  Skipping step ${step.id}: condition not met`)
          continue
        }

        // Execute step
        console.log(`▶️  Executing step ${step.id}: ${step.name}`)
        const result = await this.executeStep(step, context)

        // Store result
        if (step.outputAs) {
          context[step.outputAs] = result
          results[step.outputAs] = result
        }

        // Notify progress
        if (onProgress) {
          onProgress(step, result)
        }
      } catch (error) {
        if (step.config.skipIfFailed) {
          console.log(`⚠️  Step ${step.id} failed but marked as skippable: ${error.message}`)
          continue
        }
        throw new Error(`Step ${step.id} failed: ${error.message}`)
      }
    }

    return {
      templateId: template.id,
      inputs,
      results,
      success: this.evaluateSuccessCriteria(template.successCriteria, results),
      executedAt: new Date().toISOString()
    }
  }

  /**
   * Execute individual template step
   */
  private async executeStep(step: TemplateStep, context: Record<string, any>): Promise<any> {
    switch (step.action) {
      case 'query':
        return await this.executeQueryStep(step, context)

      case 'correlate':
        return await this.executeCorrelateStep(step, context)

      case 'aggregate':
        return await this.executeAggregateStep(step, context)

      case 'validate':
        return await this.executeValidateStep(step, context)

      case 'synthesize':
        return await this.executeSynthesizeStep(step, context)

      default:
        throw new Error(`Unknown action: ${step.action}`)
    }
  }

  /**
   * Execute query step using query builder
   */
  private async executeQueryStep(step: TemplateStep, context: Record<string, any>): Promise<any> {
    const intent = this.interpolateTemplate(step.config.intent!, context)

    if (step.config.useQueryBuilder) {
      const query = await this.queryBuilder.buildQuery({
        intent,
        targetService: step.config.service
      })

      // Execute query via call_rest_api or call_graphql
      // (This would integrate with existing tools)
      return query
    }

    throw new Error('Query execution without query builder not implemented')
  }

  /**
   * Execute correlation step
   */
  private async executeCorrelateStep(step: TemplateStep, context: Record<string, any>): Promise<any> {
    const dependencyResults = step.dependsOn?.map(dep => context[dep]) || []

    return await this.correlationEngine.correlate({
      datasets: dependencyResults,
      correlationKey: step.config.correlationKey,
      timeWindow: step.config.timeWindow
    })
  }

  /**
   * Execute aggregation step
   */
  private async executeAggregateStep(step: TemplateStep, context: Record<string, any>): Promise<any> {
    const dependencyResults = step.dependsOn?.map(dep => context[dep]) || []

    // Group by correlation key
    const grouped = new Map()
    for (const result of dependencyResults) {
      if (Array.isArray(result)) {
        for (const item of result) {
          const key = item[step.config.correlationKey!] || 'unknown'
          if (!grouped.has(key)) {
            grouped.set(key, [])
          }
          grouped.get(key).push(item)
        }
      }
    }

    return Array.from(grouped.entries()).map(([key, items]) => ({
      [step.config.correlationKey!]: key,
      count: items.length,
      items
    }))
  }

  /**
   * Execute synthesis step
   */
  private async executeSynthesizeStep(step: TemplateStep, context: Record<string, any>): Promise<any> {
    // This would call omni-agent's LLM to synthesize findings
    // For now, return context summary
    return {
      summary: 'Investigation complete',
      findings: context
    }
  }

  /**
   * Build execution plan respecting dependencies
   */
  private buildExecutionPlan(steps: TemplateStep[]): TemplateStep[] {
    const plan: TemplateStep[] = []
    const executed = new Set<string>()

    const canExecute = (step: TemplateStep) => {
      return !step.dependsOn || step.dependsOn.every(dep => executed.has(dep))
    }

    while (plan.length < steps.length) {
      const nextStep = steps.find(s => !executed.has(s.id) && canExecute(s))
      if (!nextStep) {
        throw new Error('Circular dependency detected in template')
      }
      plan.push(nextStep)
      executed.add(nextStep.id)
    }

    return plan
  }

  /**
   * Interpolate template strings with context variables
   */
  private interpolateTemplate(template: string, context: Record<string, any>): string {
    return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
      return context[key] || ''
    })
  }

  /**
   * Validate template inputs
   */
  private validateInputs(template: InvestigationTemplate, inputs: Record<string, any>): void {
    for (const input of template.inputs) {
      if (input.required && !(input.name in inputs)) {
        throw new Error(`Missing required input: ${input.name}`)
      }
    }
  }

  /**
   * Evaluate conditional expression
   */
  private evaluateCondition(condition: string, context: Record<string, any>): boolean {
    // Simple evaluation (for MVP)
    // In production, use a safe expression evaluator
    try {
      const func = new Function(...Object.keys(context), `return ${condition}`)
      return func(...Object.values(context))
    } catch {
      return false
    }
  }

  /**
   * Evaluate success criteria
   */
  private evaluateSuccessCriteria(
    criteria: InvestigationTemplate['successCriteria'],
    results: Record<string, any>
  ): boolean {
    if (!criteria) return true

    return criteria.every(c => {
      const value = this.getNestedValue(results, c.field)
      return this.compareValues(value, c.condition, c.value)
    })
  }

  private getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((curr, prop) => curr?.[prop], obj)
  }

  private compareValues(a: any, operator: string, b: any): boolean {
    switch (operator) {
      case '>': return a > b
      case '<': return a < b
      case '>=': return a >= b
      case '<=': return a <= b
      case '==': return a == b
      case '===': return a === b
      default: return false
    }
  }
}
```

**Acceptance Criteria**:
- [ ] Executor runs templates in dependency order
- [ ] Executor handles conditional steps
- [ ] Executor interpolates variables
- [ ] Executor validates inputs
- [ ] Executor reports progress
- [ ] Executor handles step failures gracefully

### Task 4: Add Template Discovery

**File**: `src/tools/template/discover-templates.ts` (new)

**Purpose**: MCP tool to discover available templates

**Implementation**:
```typescript
export const discover_templates_tool = {
  name: 'discover_templates',
  description: 'Discover available investigation templates',
  inputSchema: {
    type: 'object',
    properties: {
      category: {
        type: 'string',
        description: 'Filter by category'
      },
      requiredServices: {
        type: 'array',
        items: { type: 'string' },
        description: 'Filter by required services'
      }
    }
  }
}

export const discoverTemplatesHandler = async (args: any) => {
  const registry = TemplateRegistry.getInstance()
  const templates = registry.discover(args)

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          templates: templates.map(t => ({
            id: t.id,
            name: t.name,
            description: t.description,
            category: t.category,
            complexity: t.metadata.complexity,
            estimatedDuration: t.metadata.estimatedDuration,
            requiredServices: t.metadata.requiredServices
          }))
        }, null, 2)
      }
    ]
  }
}
```

**Acceptance Criteria**:
- [ ] Tool lists all available templates
- [ ] Tool supports filtering by category and services
- [ ] Tool returns template metadata
- [ ] Tool accessible from omni-agent

### Task 5: Add Template Execution Tool

**File**: `src/tools/template/execute-template.ts` (new)

**Purpose**: MCP tool to execute investigation template

**Implementation**:
```typescript
export const execute_template_tool = {
  name: 'execute_template',
  description: 'Execute an investigation template',
  inputSchema: {
    type: 'object',
    properties: {
      templateId: {
        type: 'string',
        description: 'Template ID to execute'
      },
      inputs: {
        type: 'object',
        description: 'Template input parameters'
      }
    },
    required: ['templateId', 'inputs']
  }
}

export const executeTemplateHandler = async (args: any) => {
  const registry = TemplateRegistry.getInstance()
  const executor = new TemplateExecutor()

  const template = registry.getTemplate(args.templateId)
  if (!template) {
    return {
      content: [{ type: 'text', text: `Template not found: ${args.templateId}` }],
      isError: true
    }
  }

  try {
    const result = await executor.execute(template, args.inputs, (step, stepResult) => {
      console.log(`✓ Completed step: ${step.name}`)
    })

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(result, null, 2)
        }
      ]
    }
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: `Template execution failed: ${error.message}`
        }
      ],
      isError: true
    }
  }
}
```

**Acceptance Criteria**:
- [ ] Tool executes templates end-to-end
- [ ] Tool reports progress
- [ ] Tool returns investigation results
- [ ] Tool handles errors gracefully

## Testing

### Unit Tests

**File**: `tests/templates/executor.test.ts`

```typescript
describe('TemplateExecutor', () => {
  it('should execute template steps in dependency order', async () => {
    const template: InvestigationTemplate = {
      id: 'test',
      name: 'Test',
      steps: [
        { id: 's1', name: 'Step 1', action: 'query', config: {}, outputAs: 'r1' },
        { id: 's2', name: 'Step 2', action: 'query', config: {}, dependsOn: ['s1'], outputAs: 'r2' }
      ],
      // ... rest of template
    }

    const executor = new TemplateExecutor()
    const plan = executor['buildExecutionPlan'](template.steps)

    expect(plan[0].id).toBe('s1')
    expect(plan[1].id).toBe('s2')
  })

  it('should skip steps when condition not met', async () => {
    // Test conditional execution
  })

  it('should interpolate variables in intent', async () => {
    const executor = new TemplateExecutor()
    const result = executor['interpolateTemplate'](
      'Find {{errorType}} errors in {{service}}',
      { errorType: '500', service: 'api' }
    )

    expect(result).toBe('Find 500 errors in api')
  })
})
```

### Integration Tests

**File**: `tests/integration/templates.test.ts`

```typescript
describe('Template System Integration', () => {
  it('should execute error investigation template', async () => {
    const executor = new TemplateExecutor()
    const template = ERROR_INVESTIGATION

    const result = await executor.execute(template, {
      errorType: '500',
      service: 'api',
      environment: 'production',
      timeRange: 'last 24 hours'
    })

    expect(result.success).toBe(true)
    expect(result.results.errorTraces).toBeDefined()
  })

  it('should execute feature planning template', async () => {
    const executor = new TemplateExecutor()
    const template = FEATURE_PLANNING

    const result = await executor.execute(template, {
      featureName: 'dark mode',
      repositories: ['ui-app', 'design-system']
    })

    expect(result.success).toBe(true)
    expect(result.results.userStories).toBeDefined()
  })
})
```

## Performance Targets

- Template execution: 2-10 minutes (depending on complexity)
- Step execution latency: < 5s per step
- Template discovery: < 10ms
- Memory footprint: < 20MB during execution

## Documentation

**File**: `docs/investigation-templates.md` (new)

Document:
1. Template system overview
2. How to use templates
3. Available templates and use cases
4. How to create custom templates
5. Template best practices

## Acceptance Criteria (Summary)

- [ ] Template system implemented
- [ ] 5 core templates implemented
- [ ] Template executor works end-to-end
- [ ] Template discovery tool implemented
- [ ] Template execution tool implemented
- [ ] Unit tests pass (>90% coverage)
- [ ] Integration tests pass
- [ ] Documentation complete

## Next Workstream

After completing WS3, proceed to:
- **WS4: Enhanced Correlation Engine** - Used by templates for correlation steps
- **WS5: Investigation Orchestrator** (omni-agent) - Uses templates for faster investigations

## Notes

- Templates are the key to zero-planning investigations
- Invest time in template design - they encode expert knowledge
- Templates should be composable (use smaller templates as building blocks)
- Track template usage to identify which templates are most valuable
