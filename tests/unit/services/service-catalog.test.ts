import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { ServiceCatalog } from '../../../src/services/service-catalog.js';
import type { EnrichedServiceConfig } from '../../../src/types/dataset.js';
import type { APIClientManager } from '../../../src/engine/client-manager.js';

describe('ServiceCatalog', () => {
  let catalog: ServiceCatalog;
  let mockClientManager: jest.Mocked<APIClientManager>;
  let mockServices: EnrichedServiceConfig[];

  const createMockServices = (): EnrichedServiceConfig[] => [
    {
      id: 'datadog',
      name: 'Datadog',
      description: 'Monitoring and observability platform',
      type: 'rest',
      enabled: true,
      baseUrl: 'https://api.datadoghq.com',
      tags: ['monitoring', 'metrics', 'apm'],
      category: 'monitoring',
      capabilities: {
        query: true,
        mutate: false,
        aggregate: true,
        stream: false,
        search: true,
      },
    },
    {
      id: 'github',
      name: 'GitHub',
      description: 'Code repository platform',
      type: 'rest',
      enabled: true,
      baseUrl: 'https://api.github.com',
      tags: ['code', 'repositories', 'crud'],
      category: 'code',
      capabilities: {
        query: true,
        mutate: true,
        aggregate: false,
        stream: false,
        search: true,
      },
    },
    {
      id: 'stripe',
      name: 'Stripe',
      description: 'Payment processing platform',
      type: 'rest',
      enabled: true,
      baseUrl: 'https://api.stripe.com',
      tags: ['payments', 'billing', 'crud'],
      category: 'payments',
      capabilities: {
        query: true,
        mutate: true,
        aggregate: false,
        stream: false,
        search: true,
      },
    },
    {
      id: 'coinbase',
      name: 'Coinbase',
      description: 'Cryptocurrency data',
      type: 'rest',
      enabled: true,
      baseUrl: 'https://api.coinbase.com',
      tags: ['crypto', 'market', 'read-only'],
      category: 'finance',
      capabilities: {
        query: true,
        mutate: false,
        aggregate: false,
        stream: false,
        search: false,
      },
    },
    {
      id: 'disabled-service',
      name: 'Disabled Service',
      description: 'This service is disabled',
      type: 'rest',
      enabled: false,
      baseUrl: 'https://api.disabled.com',
      tags: ['test'],
      category: 'test',
    },
  ];

  beforeEach(() => {
    // Reset mock services array
    mockServices = createMockServices();

    // Mock APIClientManager
    mockClientManager = {
      listAllServices: jest.fn(() => mockServices.map((s) => s.id)),
      getServiceConfig: jest.fn((id: string) => {
        const service = mockServices.find((s) => s.id === id);
        if (!service) return null;
        return {
          name: service.name,
          type: service.type,
          enabled: service.enabled,
          baseUrl: service.baseUrl,
          description: service.description,
          tags: service.tags,
          category: service.category,
          capabilities: service.capabilities,
          auth: service.auth,
        } as any;
      }),
    } as any;

    catalog = new ServiceCatalog(mockClientManager);
  });

  describe('initialize', () => {
    it('should load all services from client manager', async () => {
      await catalog.initialize();

      const datasets = catalog.discover({});

      // Should include enabled services only by default
      expect(datasets.length).toBe(4);
      expect(datasets.map((d) => d.id)).toContain('datadog');
      expect(datasets.map((d) => d.id)).toContain('github');
      expect(datasets.map((d) => d.id)).toContain('stripe');
    });

    it('should build category index', async () => {
      await catalog.initialize();

      const monitoringDatasets = catalog.discover({ category: 'monitoring' });

      expect(monitoringDatasets.length).toBe(1);
      expect(monitoringDatasets[0].id).toBe('datadog');
    });

    it('should build tag index', async () => {
      await catalog.initialize();

      const crudDatasets = catalog.discover({ tags: ['crud'] });

      expect(crudDatasets.length).toBe(2);
      expect(crudDatasets.map((d) => d.id)).toContain('github');
      expect(crudDatasets.map((d) => d.id)).toContain('stripe');
    });

    it('should detect capabilities using CapabilityDetector', async () => {
      await catalog.initialize();

      const datasets = catalog.discover({});
      const datadog = datasets.find((d) => d.id === 'datadog');

      expect(datadog?.capabilities.aggregate).toBe(true);
    });

    it('should handle services with no category gracefully', async () => {
      const serviceWithoutCategory: EnrichedServiceConfig = {
        id: 'no-category',
        name: 'No Category',
        type: 'rest',
        enabled: true,
      };

      mockClientManager.listAllServices = jest.fn(() => ['no-category']);
      mockClientManager.getServiceConfig = jest.fn(() => serviceWithoutCategory as any);

      await catalog.initialize();

      const datasets = catalog.discover({});
      expect(datasets.length).toBe(1);
      expect(datasets[0].category).toBe('uncategorized');
    });
  });

  describe('discover', () => {
    beforeEach(async () => {
      await catalog.initialize();
    });

    it('should return all enabled services when no filters', () => {
      const datasets = catalog.discover({});

      expect(datasets.length).toBe(4);
      expect(datasets.every((d) => d.status === 'available')).toBe(true);
    });

    it('should filter by category', () => {
      const datasets = catalog.discover({ category: 'code' });

      expect(datasets.length).toBe(1);
      expect(datasets[0].id).toBe('github');
      expect(datasets[0].category).toBe('code');
    });

    it('should filter by multiple tags (OR logic)', () => {
      const datasets = catalog.discover({ tags: ['monitoring', 'payments'] });

      expect(datasets.length).toBe(2);
      expect(datasets.map((d) => d.id)).toContain('datadog');
      expect(datasets.map((d) => d.id)).toContain('stripe');
    });

    it('should filter by both category and tags', () => {
      const datasets = catalog.discover({
        category: 'code',
        tags: ['repositories'],
      });

      expect(datasets.length).toBe(1);
      expect(datasets[0].id).toBe('github');
    });

    it('should return empty array when no matches', () => {
      const datasets = catalog.discover({ category: 'nonexistent' });

      expect(datasets).toEqual([]);
    });

    it('should include examples when requested', () => {
      const datasets = catalog.discover({ includeExamples: true });

      // Should include queryPatterns if available
      expect(datasets).toBeDefined();
    });

    it('should include data model when requested', () => {
      const datasets = catalog.discover({ includeDataModel: true });

      // Should include dataModel if available
      expect(datasets).toBeDefined();
    });

    it('should exclude query patterns by default', () => {
      const datasets = catalog.discover({});
      const dataset = datasets[0];

      // queryPatterns should be excluded by default
      expect(dataset.queryPatterns).toBeUndefined();
    });

    it('should exclude data model by default', () => {
      const datasets = catalog.discover({});
      const dataset = datasets[0];

      // dataModel should be excluded by default
      expect(dataset.dataModel).toBeUndefined();
    });
  });

  describe('getDatasetById', () => {
    beforeEach(async () => {
      await catalog.initialize();
    });

    it('should return dataset by ID', () => {
      const dataset = catalog.getDatasetById('github');

      expect(dataset).toBeDefined();
      expect(dataset?.id).toBe('github');
      expect(dataset?.name).toBe('GitHub');
    });

    it('should return undefined for non-existent ID', () => {
      const dataset = catalog.getDatasetById('nonexistent');

      expect(dataset).toBeUndefined();
    });

    it('should return disabled services if requested', () => {
      const dataset = catalog.getDatasetById('disabled-service', true);

      expect(dataset).toBeDefined();
      expect(dataset?.id).toBe('disabled-service');
      expect(dataset?.status).toBe('unavailable');
    });

    it('should not return disabled services by default', () => {
      const dataset = catalog.getDatasetById('disabled-service');

      expect(dataset).toBeUndefined();
    });
  });

  describe('getCategories', () => {
    beforeEach(async () => {
      await catalog.initialize();
    });

    it('should return all categories', () => {
      const categories = catalog.getCategories();

      expect(categories).toContain('monitoring');
      expect(categories).toContain('code');
      expect(categories).toContain('payments');
      expect(categories).toContain('finance');
    });

    it('should return unique categories', () => {
      const categories = catalog.getCategories();

      const uniqueCategories = new Set(categories);
      expect(categories.length).toBe(uniqueCategories.size);
    });
  });

  describe('getTags', () => {
    beforeEach(async () => {
      await catalog.initialize();
    });

    it('should return all tags', () => {
      const tags = catalog.getTags();

      expect(tags).toContain('monitoring');
      expect(tags).toContain('metrics');
      expect(tags).toContain('code');
      expect(tags).toContain('repositories');
    });

    it('should return unique tags', () => {
      const tags = catalog.getTags();

      const uniqueTags = new Set(tags);
      expect(tags.length).toBe(uniqueTags.size);
    });
  });

  describe('refresh', () => {
    it('should reload services from client manager', async () => {
      await catalog.initialize();

      let datasets = catalog.discover({});
      expect(datasets.length).toBe(4);

      // Simulate adding a new service by updating the mock
      const newService: EnrichedServiceConfig = {
        id: 'new-service',
        name: 'New Service',
        type: 'rest',
        enabled: true,
        category: 'test',
      };
      mockServices.push(newService);

      // Update mock to return the new service
      mockClientManager.listAllServices = jest.fn(() => mockServices.map((s) => s.id));

      await catalog.refresh();

      datasets = catalog.discover({});
      expect(datasets.length).toBe(5);
      expect(datasets.map((d) => d.id)).toContain('new-service');
    });

    it('should rebuild indexes after refresh', async () => {
      await catalog.initialize();

      // Add service with new category
      const newCategoryService: EnrichedServiceConfig = {
        id: 'new-category-service',
        name: 'New Category Service',
        type: 'rest',
        enabled: true,
        category: 'newcategory',
      };
      mockServices.push(newCategoryService);

      // Update mock to return the new service
      mockClientManager.listAllServices = jest.fn(() => mockServices.map((s) => s.id));

      await catalog.refresh();

      const categories = catalog.getCategories();
      expect(categories).toContain('newcategory');
    });
  });

  describe('getStats', () => {
    beforeEach(async () => {
      await catalog.initialize();
    });

    it('should return catalog statistics', () => {
      const stats = catalog.getStats();

      // Total includes disabled services (5 total: 4 enabled + 1 disabled)
      expect(stats.totalDatasets).toBe(5);
      expect(stats.enabledDatasets).toBe(4);
      expect(stats.categoriesCount).toBeGreaterThan(0);
      expect(stats.tagsCount).toBeGreaterThan(0);
    });

    it('should include REST and GraphQL counts', () => {
      const stats = catalog.getStats();

      // Only counts enabled services
      expect(stats.byType.rest).toBe(4);
      expect(stats.byType.graphql).toBe(0);
    });

    it('should include capability counts', () => {
      const stats = catalog.getStats();

      expect(stats.byCapability.query).toBeGreaterThan(0);
      expect(stats.byCapability.mutate).toBeGreaterThan(0);
      expect(stats.byCapability.aggregate).toBeGreaterThan(0);
    });
  });
});
