/**
 * ServiceCatalog - In-memory service catalog for fast dataset discovery
 * Indexes services by category and tags for efficient filtering
 */

import type {
  DatasetInfo,
  DiscoverDatasetsOptions,
  EnrichedServiceConfig,
} from '../types/dataset.js';
import { CapabilityDetector } from './capability-detector.js';
import type { APIClientManager } from '../engine/client-manager.js';

/**
 * Catalog statistics
 */
export interface CatalogStats {
  totalDatasets: number;
  enabledDatasets: number;
  categoriesCount: number;
  tagsCount: number;
  byType: {
    rest: number;
    graphql: number;
  };
  byCapability: {
    query: number;
    mutate: number;
    aggregate: number;
    stream: number;
    search: number;
  };
}

/**
 * ServiceCatalog manages the dataset catalog with fast indexing
 */
export class ServiceCatalog {
  private datasets: Map<string, DatasetInfo> = new Map();
  private categoryIndex: Map<string, Set<string>> = new Map();
  private tagIndex: Map<string, Set<string>> = new Map();
  private capabilityDetector: CapabilityDetector;

  constructor(private clientManager: APIClientManager) {
    this.capabilityDetector = new CapabilityDetector();
  }

  /**
   * Initialize catalog from services configuration
   * Loads all services and builds indexes
   */
  async initialize(): Promise<void> {
    const serviceIds = this.clientManager.listAllServices();

    for (const serviceId of serviceIds) {
      const config = this.clientManager.getServiceConfig(serviceId);
      if (!config) {
        continue;
      }

      // Build enriched config
      const enrichedConfig: EnrichedServiceConfig = {
        id: serviceId,
        name: config.name || serviceId,
        description: config.description,
        type: config.type,
        enabled: config.enabled,
        baseUrl: config.baseUrl,
        auth: config.auth,
        tags: (config as any).tags || [],
        category: (config as any).category || 'uncategorized',
        capabilities: (config as any).capabilities,
        dataModel: (config as any).dataModel,
        queryPatterns: (config as any).queryPatterns,
        documentation: (config as any).documentation,
        timeout: config.timeout,
        retries: config.retries,
      };

      // Detect capabilities if not explicitly defined
      const capabilities = this.capabilityDetector.detectCapabilities(enrichedConfig);

      // Build dataset info
      const datasetInfo: DatasetInfo = {
        id: enrichedConfig.id,
        name: enrichedConfig.name,
        description: enrichedConfig.description || '',
        type: enrichedConfig.type,
        capabilities,
        tags: enrichedConfig.tags || [],
        category: enrichedConfig.category || 'uncategorized',
        dataModel: enrichedConfig.dataModel,
        queryPatterns: enrichedConfig.queryPatterns,
        status: enrichedConfig.enabled ? 'available' : 'unavailable',
        lastChecked: new Date(),
        baseUrl: enrichedConfig.baseUrl,
        authType: enrichedConfig.auth?.type,
        documentation: enrichedConfig.documentation,
      };

      // Store dataset
      this.datasets.set(serviceId, datasetInfo);

      // Index by category
      this.indexByCategory(serviceId, datasetInfo.category);

      // Index by tags
      for (const tag of datasetInfo.tags) {
        this.indexByTag(serviceId, tag);
      }
    }
  }

  /**
   * Refresh catalog (reload from configuration)
   */
  async refresh(): Promise<void> {
    this.datasets.clear();
    this.categoryIndex.clear();
    this.tagIndex.clear();
    await this.initialize();
  }

  /**
   * Discover datasets with optional filters
   */
  discover(options: DiscoverDatasetsOptions): DatasetInfo[] {
    let results = Array.from(this.datasets.values());

    // Filter out disabled services by default
    results = results.filter((dataset) => dataset.status !== 'unavailable');

    // Filter by category
    if (options.category) {
      const categoryServiceIds = this.categoryIndex.get(options.category);
      if (categoryServiceIds) {
        results = results.filter((dataset) => categoryServiceIds.has(dataset.id));
      } else {
        return [];
      }
    }

    // Filter by tags (OR logic - match any tag)
    if (options.tags && options.tags.length > 0) {
      const matchingServiceIds = new Set<string>();
      for (const tag of options.tags) {
        const tagServiceIds = this.tagIndex.get(tag);
        if (tagServiceIds) {
          tagServiceIds.forEach((id) => matchingServiceIds.add(id));
        }
      }
      results = results.filter((dataset) => matchingServiceIds.has(dataset.id));
    }

    // Clone and filter fields based on options
    return results.map((dataset) => this.filterDatasetFields(dataset, options));
  }

  /**
   * Get dataset by ID
   */
  getDatasetById(id: string, includeDisabled = false): DatasetInfo | undefined {
    const dataset = this.datasets.get(id);
    if (!dataset) {
      return undefined;
    }

    if (!includeDisabled && dataset.status === 'unavailable') {
      return undefined;
    }

    return { ...dataset };
  }

  /**
   * Get all categories
   */
  getCategories(): string[] {
    return Array.from(this.categoryIndex.keys());
  }

  /**
   * Get all tags
   */
  getTags(): string[] {
    return Array.from(this.tagIndex.keys());
  }

  /**
   * Get catalog statistics
   */
  getStats(): CatalogStats {
    const allDatasets = Array.from(this.datasets.values());
    const enabledDatasets = allDatasets.filter((d) => d.status !== 'unavailable');

    return {
      totalDatasets: allDatasets.length,
      enabledDatasets: enabledDatasets.length,
      categoriesCount: this.categoryIndex.size,
      tagsCount: this.tagIndex.size,
      byType: {
        rest: enabledDatasets.filter((d) => d.type === 'rest').length,
        graphql: enabledDatasets.filter((d) => d.type === 'graphql').length,
      },
      byCapability: {
        query: enabledDatasets.filter((d) => d.capabilities.query).length,
        mutate: enabledDatasets.filter((d) => d.capabilities.mutate).length,
        aggregate: enabledDatasets.filter((d) => d.capabilities.aggregate).length,
        stream: enabledDatasets.filter((d) => d.capabilities.stream).length,
        search: enabledDatasets.filter((d) => d.capabilities.search).length,
      },
    };
  }

  /**
   * Index service by category
   */
  private indexByCategory(serviceId: string, category: string): void {
    if (!this.categoryIndex.has(category)) {
      this.categoryIndex.set(category, new Set());
    }
    this.categoryIndex.get(category)!.add(serviceId);
  }

  /**
   * Index service by tag
   */
  private indexByTag(serviceId: string, tag: string): void {
    if (!this.tagIndex.has(tag)) {
      this.tagIndex.set(tag, new Set());
    }
    this.tagIndex.get(tag)!.add(serviceId);
  }

  /**
   * Filter dataset fields based on discovery options
   */
  private filterDatasetFields(
    dataset: DatasetInfo,
    options: DiscoverDatasetsOptions
  ): DatasetInfo {
    const filtered = { ...dataset };

    // Remove query patterns unless explicitly requested
    if (!options.includeExamples) {
      delete filtered.queryPatterns;
    }

    // Remove data model unless explicitly requested
    if (!options.includeDataModel) {
      delete filtered.dataModel;
    }

    return filtered;
  }
}
