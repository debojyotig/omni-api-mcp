/**
 * QueryBuilder - Main Query Builder Orchestrator
 *
 * Translates natural language investigation intents into service-specific API queries.
 * Uses IntentParser, service templates, and ServiceCatalog.
 */

import { IntentParser } from './intent-parser.js';
import { LLMIntentExtractor } from './llm-extractor.js';
import { ServiceCatalog } from '../services/service-catalog.js';
import { matchDataDogTemplate, type DataDogQueryParams } from './templates/datadog-templates.js';
import { matchGitHubTemplate, type GitHubQueryParams } from './templates/github-templates.js';
import { matchStripeTemplate, type StripeQueryParams } from './templates/stripe-templates.js';
import type {
  QueryBuildRequest,
  QueryBuildResponse,
  ParsedIntent,
  RestQuery,
  GraphQLQuery,
  QueryValidation
} from '../types/query-builder.js';
import type { DatasetInfo } from '../types/dataset.js';

export interface QueryBuilderConfig {
  serviceCatalog: ServiceCatalog;
  anthropicApiKey?: string;
}

export class QueryBuilder {
  private intentParser: IntentParser;
  private serviceCatalog: ServiceCatalog;

  // Service to entity mapping for auto-detection
  private readonly entityServiceMap: Record<string, string> = {
    // DataDog entities - APM/RUM
    'error': 'datadog',
    'error_rate': 'datadog',
    'trace': 'datadog',
    'span': 'datadog',
    'log': 'datadog',
    'event': 'datadog',

    // DataDog entities - Monitoring
    'monitor': 'datadog',
    'alert': 'datadog',

    // DataDog entities - Metrics/Infrastructure
    'metric': 'datadog',
    'kubernetes': 'datadog',
    'pod': 'datadog',
    'node': 'datadog',
    'database': 'datadog',
    'mysql': 'datadog',
    'postgresql': 'datadog',
    'cache': 'datadog',
    'redis': 'datadog',
    'memcached': 'datadog',

    // DataDog entities - Dependencies
    'dependency': 'datadog',
    'relation': 'datadog',
    'service': 'datadog',

    // GitHub entities
    'commit': 'github',
    'issue': 'github',
    'pull request': 'github',
    'pr': 'github',
    'repository': 'github',
    'repo': 'github',
    'branch': 'github',

    // Stripe entities
    'charge': 'stripe',
    'customer': 'stripe',
    'invoice': 'stripe',
    'subscription': 'stripe',
    'payment': 'stripe'
  };

  constructor(config: ServiceCatalog | QueryBuilderConfig) {
    // Support both old (ServiceCatalog) and new (QueryBuilderConfig) constructor signatures
    if ('getDatasetById' in config) {
      // Old signature: ServiceCatalog passed directly
      this.serviceCatalog = config;
      this.intentParser = new IntentParser();
    } else {
      // New signature: QueryBuilderConfig with optional LLM extractor
      this.serviceCatalog = config.serviceCatalog;

      const llmExtractor = config.anthropicApiKey
        ? new LLMIntentExtractor({ apiKey: config.anthropicApiKey })
        : undefined;

      this.intentParser = new IntentParser(llmExtractor);
    }
  }

  /**
   * Build query from natural language intent
   */
  async buildQuery(request: QueryBuildRequest): Promise<QueryBuildResponse> {
    // Step 1: Parse intent (now async with LLM support)
    const parsedIntent = await this.intentParser.parse(request.intent, request.context);

    // Step 2: Detect target service (if not provided)
    const targetService = request.targetService || await this.detectService(parsedIntent);

    // Step 3: Get service metadata from catalog
    const dataset = this.serviceCatalog.getDatasetById(targetService);
    if (!dataset) {
      throw new Error(`Service not found: ${targetService}`);
    }

    // Step 4: Match template or build custom query
    const queryResult = await this.buildQueryForService(
      targetService,
      parsedIntent,
      dataset
    );

    // Step 5: Validate query
    const validation = this.validateQuery(queryResult.query, dataset, parsedIntent);

    // Step 6: Generate response
    return {
      service: targetService,
      queryType: dataset.type,
      restQuery: dataset.type === 'rest' ? queryResult.query as RestQuery : undefined,
      graphqlQuery: dataset.type === 'graphql' ? queryResult.query as GraphQLQuery : undefined,
      confidence: validation.confidence,
      explanation: this.generateExplanation(parsedIntent, queryResult.query, targetService),
      alternatives: validation.confidence < 0.8 ? await this.getAlternatives(request, parsedIntent) : undefined
    };
  }

  /**
   * Detect which service to query based on intent
   */
  private async detectService(intent: ParsedIntent): Promise<string> {
    // Try to match entity to service
    const detectedService = this.entityServiceMap[intent.entity];
    if (detectedService) {
      // Verify service is available
      const dataset = this.serviceCatalog.getDatasetById(detectedService);
      if (dataset) {
        return detectedService;
      }
    }

    // Fallback: use first available service with required capabilities
    const requiredCapability = this.getRequiredCapability(intent.action);
    const datasets = this.serviceCatalog.discover({});

    for (const dataset of datasets) {
      if (requiredCapability && dataset.capabilities[requiredCapability]) {
        return dataset.id;
      }
    }

    // Last resort: return first available service
    return datasets[0]?.id || 'datadog';
  }

  /**
   * Get required capability for an action
   */
  private getRequiredCapability(action: ParsedIntent['action']): keyof DatasetInfo['capabilities'] | null {
    switch (action) {
      case 'search':
      case 'list':
      case 'filter':
        return 'search';
      case 'count':
      case 'aggregate':
        return 'aggregate';
      default:
        return null;
    }
  }

  /**
   * Build query for a specific service
   */
  private async buildQueryForService(
    service: string,
    intent: ParsedIntent,
    dataset: DatasetInfo
  ): Promise<{ query: RestQuery | GraphQLQuery; category: string }> {
    // Try to match a template
    const templateMatch = this.matchTemplate(service, intent);

    if (templateMatch) {
      // Build query from template
      const params = this.intentToParams(service, intent);
      const query = templateMatch.template(params);
      return {
        query,
        category: templateMatch.category
      };
    }

    // Fallback: build generic query
    return {
      query: this.buildGenericQuery(service, intent, dataset),
      category: 'generic'
    };
  }

  /**
   * Match intent to service-specific template
   */
  private matchTemplate(service: string, intent: ParsedIntent): {
    template: (params: any) => RestQuery | GraphQLQuery;
    category: string;
  } | null {
    switch (service) {
      case 'datadog':
        return matchDataDogTemplate(intent);
      case 'github':
        return matchGitHubTemplate(intent);
      case 'stripe':
        return matchStripeTemplate(intent);
      default:
        return null;
    }
  }

  /**
   * Convert parsed intent to service-specific parameters
   */
  private intentToParams(service: string, intent: ParsedIntent): any {
    const baseParams = {
      timeRange: intent.timeRange,
      limit: intent.limit
    };

    // Extract service-specific parameters from filters
    switch (service) {
      case 'datadog':
        return {
          ...baseParams,
          service: intent.filters.find(f => f.field === 'service')?.value,
          env: intent.filters.find(f => f.field === 'env')?.value,
          operationPattern: intent.filters.find(f => f.field === 'operation_name')?.value
        } as DataDogQueryParams;

      case 'github':
        return {
          ...baseParams,
          owner: intent.filters.find(f => f.field === 'owner')?.value,
          repo: intent.filters.find(f => f.field === 'repo')?.value,
          state: intent.filters.find(f => f.field === 'state')?.value
        } as GitHubQueryParams;

      case 'stripe':
        return {
          ...baseParams,
          customerId: intent.filters.find(f => f.field === 'customer' || f.field === 'customerId')?.value,
          status: intent.filters.find(f => f.field === 'status')?.value
        };

      default:
        return baseParams;
    }
  }

  /**
   * Build generic query when no template matches
   */
  private buildGenericQuery(service: string, intent: ParsedIntent, dataset: DatasetInfo): RestQuery | GraphQLQuery {
    if (dataset.type === 'rest') {
      // Build generic REST query
      return {
        method: 'GET',
        path: `/api/v1/${intent.entity}`,
        queryParams: this.intentFiltersToQueryParams(intent.filters)
      };
    } else {
      // Build generic GraphQL query
      return {
        query: `query { ${intent.entity} { id } }`,
        variables: {}
      };
    }
  }

  /**
   * Convert intent filters to query parameters
   */
  private intentFiltersToQueryParams(filters: ParsedIntent['filters']): Record<string, any> {
    const params: Record<string, any> = {};
    for (const filter of filters) {
      // Simple mapping (operators not supported in generic query params)
      params[filter.field] = filter.value;
    }
    return params;
  }

  /**
   * Validate built query
   */
  private validateQuery(query: RestQuery | GraphQLQuery, dataset: DatasetInfo, intent: ParsedIntent): QueryValidation {
    const errors: string[] = [];
    const warnings: string[] = [];
    let confidence = 1.0;

    // Check if REST query has required fields
    if (dataset.type === 'rest') {
      const restQuery = query as RestQuery;
      if (!restQuery.method || !restQuery.path) {
        errors.push('Invalid REST query structure: missing method or path');
        confidence -= 0.5;
      }
    }

    // Check if GraphQL query has required fields
    if (dataset.type === 'graphql') {
      const graphqlQuery = query as GraphQLQuery;
      if (!graphqlQuery.query) {
        errors.push('Invalid GraphQL query structure: missing query');
        confidence -= 0.5;
      }
    }

    // Check if service supports required capabilities
    if (intent.aggregation && !dataset.capabilities.aggregate) {
      warnings.push(`Service "${dataset.name}" may not support aggregation operations`);
      confidence -= 0.2;
    }

    if (intent.action === 'search' && !dataset.capabilities.search) {
      warnings.push(`Service "${dataset.name}" may not support search operations`);
      confidence -= 0.2;
    }

    // Check if time range is reasonable
    if (intent.timeRange) {
      const start = new Date(intent.timeRange.start);
      const end = new Date(intent.timeRange.end);
      const daysDiff = (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24);

      if (daysDiff > 90) {
        warnings.push('Time range is very large (>90 days), query may be slow or fail');
        confidence -= 0.1;
      }
    }

    return {
      valid: errors.length === 0,
      confidence: Math.max(0, Math.min(1, confidence)),
      errors,
      warnings
    };
  }

  /**
   * Generate human-readable explanation
   */
  private generateExplanation(intent: ParsedIntent, query: RestQuery | GraphQLQuery, service: string): string {
    const parts: string[] = [];

    // Action description
    parts.push(`This query ${intent.action}s ${intent.entity}`);

    // Service
    parts.push(`from ${service}`);

    // Filters
    if (intent.filters.length > 0) {
      const filterDesc = intent.filters
        .map(f => `${f.field} ${f.operator} ${f.value}`)
        .join(', ');
      parts.push(`where ${filterDesc}`);
    }

    // Time range
    if (intent.timeRange?.relative) {
      parts.push(`over the ${intent.timeRange.relative}`);
    }

    // Aggregation
    if (intent.aggregation) {
      parts.push(`using ${intent.aggregation.function} aggregation`);
    }

    // Limit
    if (intent.limit) {
      parts.push(`limited to ${intent.limit} results`);
    }

    return parts.join(' ') + '.';
  }

  /**
   * Generate alternative query interpretations
   */
  private async getAlternatives(request: QueryBuildRequest, intent: ParsedIntent): Promise<QueryBuildResponse[]> {
    const alternatives: QueryBuildResponse[] = [];

    // Try other services that might match
    const alternativeServices = this.getAlternativeServices(intent.entity);

    for (const altService of alternativeServices) {
      try {
        const altRequest = { ...request, targetService: altService };
        const altResponse = await this.buildQuery(altRequest);

        // Only include if confidence is reasonable
        if (altResponse.confidence > 0.5) {
          alternatives.push(altResponse);
        }
      } catch (error) {
        // Skip if service fails
        continue;
      }
    }

    return alternatives.slice(0, 3);  // Max 3 alternatives
  }

  /**
   * Get alternative services that might handle this entity
   */
  private getAlternativeServices(entity: string): string[] {
    const alternatives: string[] = [];

    // Find all services that could handle this entity
    for (const [mappedEntity, service] of Object.entries(this.entityServiceMap)) {
      if (mappedEntity.includes(entity) || entity.includes(mappedEntity)) {
        if (!alternatives.includes(service)) {
          alternatives.push(service);
        }
      }
    }

    return alternatives;
  }
}
