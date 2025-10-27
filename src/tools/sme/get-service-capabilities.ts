/**
 * get_service_capabilities MCP Tool
 *
 * Discovers service capabilities including endpoints, query languages,
 * filter patterns, and use case examples.
 */

import { z } from 'zod';
import { KnowledgeBase, EndpointSpec, QueryLanguage } from '../../sme/types.js';

const GetServiceCapabilitiesInputSchema = z.object({
  service: z.string().describe('Service identifier (e.g., "datadog")'),
  category: z
    .string()
    .optional()
    .describe('Optional: Filter by category (e.g., "metrics", "apm", "error_monitoring")'),
});

type GetServiceCapabilitiesInput = {
  service: string;
  category?: string;
};

interface ServiceMetadataSummary {
  id: string;
  name: string;
  description: string;
  documentation: string;
  versions: string[];
  authenticationType: string;
}

interface EndpointSummary {
  id: string;
  method: string;
  path: string;
  category: string;
  description: string;
}

interface QueryLanguageSummary {
  name: string;
  description: string;
  aggregation_functions?: Array<{ name: string; description: string }>;
  operators?: string[];
}

interface FilterPatternSummary {
  id: string;
  category: string;
  description: string;
  syntax: string;
  exampleCount: number;
}

interface UseCaseSummary {
  id: string;
  name: string;
  category: string;
  description: string;
  difficulty?: string;
}

interface CapabilitiesStatistics {
  totalEndpoints: number;
  totalFilterPatterns: number;
  totalUseCases: number;
  categories: string[];
}

interface GetServiceCapabilitiesOutput {
  success: boolean;
  service?: ServiceMetadataSummary;
  endpoints?: EndpointSummary[];
  queryLanguages?: QueryLanguageSummary[];
  filterPatterns?: FilterPatternSummary[];
  useCases?: UseCaseSummary[];
  endpointsByCategory?: Record<string, EndpointSummary[]>;
  filterPatternsByCategory?: Record<string, FilterPatternSummary[]>;
  statistics?: CapabilitiesStatistics;
  error?: string;
}

export class GetServiceCapabilitiesTool {
  private knowledgeBase: KnowledgeBase;

  constructor(knowledgeBase: KnowledgeBase) {
    this.knowledgeBase = knowledgeBase;
  }

  getDefinition() {
    return {
      name: 'get_service_capabilities',
      description: `Discovers service capabilities including endpoints, query languages, filter patterns, and examples.

**WHEN TO USE:**
- Learning what a service can do
- Discovering available API endpoints
- Understanding supported query types
- Finding filter patterns for common tasks
- Exploring use case examples
- Planning API integrations

**WHAT IT RETURNS:**
- success (boolean): Whether discovery succeeded
- service (object): Service metadata (name, description, auth type)
- endpoints (array): Available API endpoints with methods and paths
- queryLanguages (array): Supported query languages and syntax
- filterPatterns (array): Pre-built filter patterns for common tasks
- useCases (array): Example use cases with complete queries
- endpointsByCategory (object): Endpoints grouped by category
- filterPatternsByCategory (object): Patterns grouped by category
- statistics (object): Summary counts and categories

**USE CASES:**

1. **Service Discovery**
   - "What can I do with DataDog API?"
   - "What endpoints are available?"
   - "What query languages are supported?"

2. **Category Exploration**
   - Filter by category="metrics" to see metrics endpoints
   - Filter by category="apm" for APM/tracing endpoints
   - Filter by category="error_monitoring" for error tracking

3. **Query Learning**
   - See available aggregation functions
   - Understand filter syntax
   - Learn from use case examples

4. **Integration Planning**
   - Identify required endpoints
   - Check authentication requirements
   - Review rate limiting policies

**EXAMPLES:**

Example 1: Full service overview
\`\`\`json
{
  "service": "datadog"
}
\`\`\`
Returns: Complete service capabilities with all endpoints, patterns, and examples

Example 2: Metrics-specific capabilities
\`\`\`json
{
  "service": "datadog",
  "category": "metrics"
}
\`\`\`
Returns: Only metrics-related endpoints and use cases

Example 3: Error monitoring capabilities
\`\`\`json
{
  "service": "datadog",
  "category": "error_monitoring"
}
\`\`\`
Returns: Error tracking endpoints, filters, and examples

**ENDPOINT SUMMARY FIELDS:**
- id: Unique endpoint identifier
- method: HTTP method (GET, POST, etc.)
- path: API endpoint path
- category: Endpoint category
- description: What the endpoint does

**QUERY LANGUAGE FIELDS:**
- name: Language name (e.g., "Metrics Query Language")
- description: Overview of the language
- aggregation_functions: Available functions (avg, sum, max, etc.)
- operators: Comparison operators (:, :>, :>=, etc.)

**FILTER PATTERN FIELDS:**
- id: Pattern identifier
- category: Pattern category
- description: What the pattern filters
- syntax: Example syntax
- exampleCount: Number of examples available

**USE CASE FIELDS:**
- id: Use case identifier
- name: Use case name
- category: Use case category
- description: What the use case demonstrates
- difficulty: Beginner, intermediate, advanced

**STATISTICS:**
- totalEndpoints: Number of available endpoints
- totalFilterPatterns: Number of filter patterns
- totalUseCases: Number of example use cases
- categories: List of all categories

**PRACTICAL APPLICATIONS:**

1. **API Exploration**: Understand service before first API call
2. **Documentation**: Generate service capability reports
3. **Planning**: Identify endpoints needed for integration
4. **Learning**: Study examples before building queries
5. **Discovery**: Find patterns for common monitoring tasks

**LIMITATIONS:**
- Shows available capabilities, not account-specific data
- Cannot verify if you have permissions for all endpoints
- Does not show custom metrics or attributes from your account
- Static capability listing, not real-time service status`,
      inputSchema: {
        type: 'object',
        properties: {
          service: {
            type: 'string',
            description: 'Service identifier (e.g., "datadog")',
          },
          category: {
            type: 'string',
            description:
              'Optional: Filter by category (e.g., "metrics", "apm", "error_monitoring")',
          },
        },
        required: ['service'],
      },
    };
  }

  async execute(
    input: GetServiceCapabilitiesInput
  ): Promise<GetServiceCapabilitiesOutput> {
    try {
      // Validate input
      const validated = GetServiceCapabilitiesInputSchema.parse(input);

      // Validate service matches knowledge base
      if (validated.service !== this.knowledgeBase.service.id) {
        return {
          success: false,
          error: `Unknown service: ${validated.service}. This tool is configured for ${this.knowledgeBase.service.id}`,
        };
      }

      const category = validated.category?.toLowerCase();

      // Build service summary
      const service: ServiceMetadataSummary = {
        id: this.knowledgeBase.service.id,
        name: this.knowledgeBase.service.name,
        description: this.knowledgeBase.service.description,
        documentation: this.knowledgeBase.service.documentation,
        versions: this.knowledgeBase.service.versions,
        authenticationType: this.knowledgeBase.service.authentication.type,
      };

      // Filter and summarize endpoints
      let endpoints = this.knowledgeBase.endpoints.map(
        (e): EndpointSummary => ({
          id: e.id,
          method: e.method,
          path: e.path,
          category: e.category,
          description: e.description,
        })
      );

      if (category) {
        endpoints = endpoints.filter(
          (e) => e.category.toLowerCase() === category
        );
      }

      // Group endpoints by category
      const endpointsByCategory: Record<string, EndpointSummary[]> = {};
      for (const endpoint of endpoints) {
        if (!endpointsByCategory[endpoint.category]) {
          endpointsByCategory[endpoint.category] = [];
        }
        endpointsByCategory[endpoint.category].push(endpoint);
      }

      // Summarize query languages
      const queryLanguages: QueryLanguageSummary[] = Object.values(
        this.knowledgeBase.queryLanguages
      ).map((ql) => ({
        name: ql.name,
        description: ql.description,
        aggregation_functions: ql.aggregation_functions,
        operators: ql.comparison_operators?.map((op) => op.operator),
      }));

      // Summarize filter patterns
      let filterPatterns: FilterPatternSummary[] = Object.entries(
        this.knowledgeBase.filterPatterns
      ).map(([id, pattern]) => ({
        id,
        category: pattern.category,
        description: pattern.description,
        syntax: pattern.syntax,
        exampleCount: pattern.examples.length,
      }));

      // Group filter patterns by category
      const filterPatternsByCategory: Record<string, FilterPatternSummary[]> =
        {};
      for (const pattern of filterPatterns) {
        if (!filterPatternsByCategory[pattern.category]) {
          filterPatternsByCategory[pattern.category] = [];
        }
        filterPatternsByCategory[pattern.category].push(pattern);
      }

      // Filter and summarize use cases
      let useCases = this.knowledgeBase.useCases.map(
        (uc): UseCaseSummary => ({
          id: uc.id,
          name: uc.name,
          category: uc.category,
          description: uc.description,
          difficulty: uc.difficulty,
        })
      );

      if (category) {
        useCases = useCases.filter(
          (uc) => uc.category.toLowerCase().includes(category)
        );
      }

      // Calculate statistics
      const allCategories = new Set<string>();
      endpoints.forEach((e) => allCategories.add(e.category));
      filterPatterns.forEach((p) => allCategories.add(p.category));
      useCases.forEach((uc) => allCategories.add(uc.category));

      const statistics: CapabilitiesStatistics = {
        totalEndpoints: endpoints.length,
        totalFilterPatterns: filterPatterns.length,
        totalUseCases: useCases.length,
        categories: Array.from(allCategories),
      };

      return {
        success: true,
        service,
        endpoints,
        queryLanguages,
        filterPatterns,
        useCases,
        endpointsByCategory,
        filterPatternsByCategory,
        statistics,
      };
    } catch (error: any) {
      return {
        success: false,
        error: `Service capabilities discovery failed: ${error.message}`,
      };
    }
  }
}
