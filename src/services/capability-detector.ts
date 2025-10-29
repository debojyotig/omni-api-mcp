/**
 * CapabilityDetector - Automatically detects service capabilities
 * from configuration metadata (tags, description, type)
 */

import type { ServiceCapabilities, EnrichedServiceConfig } from '../types/dataset.js';

/**
 * CapabilityDetector analyzes service configuration to determine
 * what operations the service supports
 */
export class CapabilityDetector {
  /**
   * Detect capabilities from service configuration
   * Returns explicit capabilities if provided, otherwise infers from metadata
   */
  detectCapabilities(config: EnrichedServiceConfig): ServiceCapabilities {
    // If capabilities are explicitly defined, use them
    if (config.capabilities) {
      return config.capabilities;
    }

    // Otherwise, infer capabilities from configuration
    return {
      query: this.hasQueryCapability(config),
      mutate: this.hasMutateCapability(config),
      aggregate: this.hasAggregateCapability(config),
      stream: this.hasStreamCapability(config),
      search: this.hasSearchCapability(config),
    };
  }

  /**
   * Check if service supports querying/reading data
   * All REST and GraphQL services typically support queries
   */
  private hasQueryCapability(config: EnrichedServiceConfig): boolean {
    // REST and GraphQL services support querying by default
    return config.type === 'rest' || config.type === 'graphql';
  }

  /**
   * Check if service supports mutations (create/update/delete)
   * Detected from tags, description, or service type
   */
  private hasMutateCapability(config: EnrichedServiceConfig): boolean {
    // Check for read-only indicators
    if (this.hasTag(config, ['read-only', 'readonly', 'public'])) {
      return false;
    }

    // Check for write/mutate indicators in tags
    if (this.hasTag(config, ['crud', 'write', 'mutate', 'create', 'update', 'delete'])) {
      return true;
    }

    // Check description for mutation keywords
    const description = config.description?.toLowerCase() || '';
    const mutateKeywords = [
      'create',
      'update',
      'delete',
      'modify',
      'write',
      'post',
      'put',
      'patch',
      'mutation',
    ];

    if (mutateKeywords.some((keyword) => description.includes(keyword))) {
      return true;
    }

    // GraphQL services with "mutation" in description
    if (config.type === 'graphql' && description.includes('mutation')) {
      return true;
    }

    // Default to false (assume read-only unless indicated otherwise)
    return false;
  }

  /**
   * Check if service supports aggregation operations
   * Typically for metrics, analytics, or monitoring services
   */
  private hasAggregateCapability(config: EnrichedServiceConfig): boolean {
    // Check tags for aggregation indicators
    if (
      this.hasTag(config, [
        'aggregation',
        'metrics',
        'analytics',
        'monitoring',
        'observability',
        'apm',
      ])
    ) {
      return true;
    }

    // Check description for aggregation keywords
    const description = config.description?.toLowerCase() || '';
    const aggregateKeywords = ['aggregate', 'aggregation', 'metrics', 'analytics', 'sum', 'avg'];

    return aggregateKeywords.some((keyword) => description.includes(keyword));
  }

  /**
   * Check if service supports streaming
   * For real-time or event-driven services
   */
  private hasStreamCapability(config: EnrichedServiceConfig): boolean {
    // Check tags for streaming indicators
    if (this.hasTag(config, ['streaming', 'stream', 'realtime', 'websocket', 'sse', 'events'])) {
      return true;
    }

    // Check description for streaming keywords
    const description = config.description?.toLowerCase() || '';
    const streamKeywords = ['stream', 'streaming', 'real-time', 'realtime', 'websocket', 'sse'];

    return streamKeywords.some((keyword) => description.includes(keyword));
  }

  /**
   * Check if service supports search/filtering
   */
  private hasSearchCapability(config: EnrichedServiceConfig): boolean {
    // Check tags for search indicators
    if (this.hasTag(config, ['search', 'filter', 'query', 'find'])) {
      return true;
    }

    // Check description for search keywords
    const description = config.description?.toLowerCase() || '';
    const searchKeywords = ['search', 'filter', 'query', 'find'];

    return searchKeywords.some((keyword) => description.includes(keyword));
  }

  /**
   * Helper: Check if config has any of the specified tags
   */
  private hasTag(config: EnrichedServiceConfig, keywords: string[]): boolean {
    if (!config.tags || config.tags.length === 0) {
      return false;
    }

    const normalizedTags = config.tags.map((tag) => tag.toLowerCase());
    return keywords.some((keyword) => normalizedTags.includes(keyword.toLowerCase()));
  }
}
