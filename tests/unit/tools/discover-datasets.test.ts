import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { DiscoverDatasetsTool } from '../../../src/tools/discovery/discover-datasets.js';
import type { ServiceCatalog } from '../../../src/services/service-catalog.js';
import type { DatasetInfo } from '../../../src/types/dataset.js';

describe('DiscoverDatasetsTool', () => {
  let tool: DiscoverDatasetsTool;
  let mockCatalog: jest.Mocked<ServiceCatalog>;

  const mockDatasets: DatasetInfo[] = [
    {
      id: 'datadog',
      name: 'Datadog',
      description: 'Monitoring platform',
      type: 'rest',
      capabilities: {
        query: true,
        mutate: false,
        aggregate: true,
        stream: false,
        search: true,
      },
      tags: ['monitoring', 'metrics'],
      category: 'monitoring',
      status: 'available',
      lastChecked: new Date('2024-01-01'),
      baseUrl: 'https://api.datadoghq.com',
    },
    {
      id: 'github',
      name: 'GitHub',
      description: 'Code platform',
      type: 'rest',
      capabilities: {
        query: true,
        mutate: true,
        aggregate: false,
        stream: false,
        search: true,
      },
      tags: ['code', 'repositories'],
      category: 'code',
      status: 'available',
      lastChecked: new Date('2024-01-01'),
      baseUrl: 'https://api.github.com',
    },
  ];

  beforeEach(() => {
    mockCatalog = {
      discover: jest.fn((options: any) => {
        if (options.category === 'monitoring') {
          return mockDatasets.filter((d) => d.category === 'monitoring');
        }
        if (options.tags?.includes('code')) {
          return mockDatasets.filter((d) => d.tags.includes('code'));
        }
        return [...mockDatasets];
      }),
      getCategories: jest.fn(() => ['monitoring', 'code']),
      getTags: jest.fn(() => ['monitoring', 'metrics', 'code', 'repositories']),
      getStats: jest.fn(() => ({
        totalDatasets: 2,
        enabledDatasets: 2,
        categoriesCount: 2,
        tagsCount: 4,
        byType: { rest: 2, graphql: 0 },
        byCapability: { query: 2, mutate: 1, aggregate: 1, stream: 0, search: 2 },
      })),
    } as any;

    tool = new DiscoverDatasetsTool(mockCatalog);
  });

  describe('getDefinition', () => {
    it('should return tool definition with correct name', () => {
      const definition = DiscoverDatasetsTool.getDefinition();

      expect(definition.name).toBe('discover_datasets');
    });

    it('should include comprehensive description', () => {
      const definition = DiscoverDatasetsTool.getDefinition();

      expect(definition.description).toContain('Discover all available datasets');
      expect(definition.description).toContain('WHEN TO USE');
      expect(definition.description).toContain('WHAT IT RETURNS');
    });

    it('should have correct input schema', () => {
      const definition = DiscoverDatasetsTool.getDefinition();

      expect(definition.inputSchema.type).toBe('object');
      expect(definition.inputSchema.properties).toHaveProperty('category');
      expect(definition.inputSchema.properties).toHaveProperty('tags');
      expect(definition.inputSchema.properties).toHaveProperty('includeExamples');
      expect(definition.inputSchema.properties).toHaveProperty('includeDataModel');
    });
  });

  describe('execute', () => {
    it('should return all datasets with no filters', async () => {
      const result = await tool.execute({});

      expect(result.success).toBe(true);
      expect(result.total).toBe(2);
      expect(result.datasets).toHaveLength(2);
      expect(mockCatalog.discover).toHaveBeenCalledWith({});
    });

    it('should filter by category', async () => {
      const result = await tool.execute({ category: 'monitoring' });

      expect(result.success).toBe(true);
      expect(result.total).toBe(1);
      expect(result.datasets[0].category).toBe('monitoring');
      expect(mockCatalog.discover).toHaveBeenCalledWith({ category: 'monitoring' });
    });

    it('should filter by tags', async () => {
      const result = await tool.execute({ tags: ['code'] });

      expect(result.success).toBe(true);
      expect(result.total).toBe(1);
      expect(result.datasets[0].tags).toContain('code');
      expect(mockCatalog.discover).toHaveBeenCalledWith({ tags: ['code'] });
    });

    it('should include examples when requested', async () => {
      const result = await tool.execute({ includeExamples: true });

      expect(result.success).toBe(true);
      expect(mockCatalog.discover).toHaveBeenCalledWith({ includeExamples: true });
    });

    it('should include data model when requested', async () => {
      const result = await tool.execute({ includeDataModel: true });

      expect(result.success).toBe(true);
      expect(mockCatalog.discover).toHaveBeenCalledWith({ includeDataModel: true });
    });

    it('should handle multiple filters', async () => {
      const result = await tool.execute({
        category: 'monitoring',
        tags: ['metrics'],
        includeExamples: true,
      });

      expect(result.success).toBe(true);
      expect(mockCatalog.discover).toHaveBeenCalledWith({
        category: 'monitoring',
        tags: ['metrics'],
        includeExamples: true,
      });
    });

    it('should return empty array when no matches', async () => {
      mockCatalog.discover = jest.fn(() => []);

      const result = await tool.execute({ category: 'nonexistent' });

      expect(result.success).toBe(true);
      expect(result.total).toBe(0);
      expect(result.datasets).toEqual([]);
    });

    it('should handle validation errors', async () => {
      const result = await tool.execute({ tags: 'invalid' as any });

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.error?.code).toBe('VALIDATION_ERROR');
    });

    it('should handle catalog errors', async () => {
      mockCatalog.discover = jest.fn(() => {
        throw new Error('Catalog error');
      });

      const result = await tool.execute({});

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.error?.code).toBe('DISCOVERY_ERROR');
      expect(result.error?.message).toContain('Catalog error');
    });

    it('should serialize dates properly', async () => {
      const result = await tool.execute({});

      expect(result.success).toBe(true);
      // Dates should be serialized as ISO strings
      expect(typeof result.datasets[0].lastChecked).toBe('string');
    });

    it('should include all required fields in response', async () => {
      const result = await tool.execute({});

      expect(result).toHaveProperty('success');
      expect(result).toHaveProperty('total');
      expect(result).toHaveProperty('datasets');
    });

    it('should include dataset metadata', async () => {
      const result = await tool.execute({});

      const dataset = result.datasets[0];
      expect(dataset).toHaveProperty('id');
      expect(dataset).toHaveProperty('name');
      expect(dataset).toHaveProperty('description');
      expect(dataset).toHaveProperty('type');
      expect(dataset).toHaveProperty('capabilities');
      expect(dataset).toHaveProperty('tags');
      expect(dataset).toHaveProperty('category');
      expect(dataset).toHaveProperty('status');
    });

    it('should validate input schema', async () => {
      // Invalid category type
      const result1 = await tool.execute({ category: 123 as any });
      expect(result1.success).toBe(false);
      expect(result1.error?.code).toBe('VALIDATION_ERROR');

      // Invalid tags type
      const result2 = await tool.execute({ tags: 'string' as any });
      expect(result2.success).toBe(false);
      expect(result2.error?.code).toBe('VALIDATION_ERROR');

      // Invalid includeExamples type
      const result3 = await tool.execute({ includeExamples: 'yes' as any });
      expect(result3.success).toBe(false);
      expect(result3.error?.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('response format', () => {
    it('should return datasets with proper structure', async () => {
      const result = await tool.execute({});

      expect(result.datasets[0]).toMatchObject({
        id: expect.any(String),
        name: expect.any(String),
        description: expect.any(String),
        type: expect.stringMatching(/^(rest|graphql)$/),
        capabilities: {
          query: expect.any(Boolean),
          mutate: expect.any(Boolean),
          aggregate: expect.any(Boolean),
          stream: expect.any(Boolean),
          search: expect.any(Boolean),
        },
        tags: expect.any(Array),
        category: expect.any(String),
        status: expect.stringMatching(/^(available|degraded|unavailable)$/),
      });
    });

    it('should handle empty datasets gracefully', async () => {
      mockCatalog.discover = jest.fn(() => []);

      const result = await tool.execute({});

      expect(result).toEqual({
        success: true,
        total: 0,
        datasets: [],
      });
    });
  });
});
