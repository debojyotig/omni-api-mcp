/**
 * Integration tests for dataset discovery
 * Tests the full flow: services.json → ServiceCatalog → discover_datasets tool
 */

import { describe, it, expect, beforeAll } from '@jest/globals';
import { ServiceCatalog } from '../../src/services/service-catalog.js';
import { DiscoverDatasetsTool } from '../../src/tools/discovery/discover-datasets.js';
import { APIClientManager } from '../../src/engine/client-manager.js';
import { loadServiceRegistry } from '../../src/config/loader.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CONFIG_PATH = path.resolve(__dirname, '../../config/services.json');

describe('Dataset Discovery Integration', () => {
  let catalog: ServiceCatalog;
  let tool: DiscoverDatasetsTool;
  let clientManager: APIClientManager;

  beforeAll(async () => {
    // Load real service configuration
    const { registry } = await loadServiceRegistry({
      configPath: CONFIG_PATH,
      validateEnvVars: false,
    });

    // Initialize client manager
    clientManager = new APIClientManager(registry);

    // Initialize service catalog
    catalog = new ServiceCatalog(clientManager);
    await catalog.initialize();

    // Initialize tool
    tool = new DiscoverDatasetsTool(catalog);
  });

  describe('ServiceCatalog with enriched services.json', () => {
    it('should load all services from configuration', () => {
      const stats = catalog.getStats();

      // We have 15+ services in services.json
      expect(stats.totalDatasets).toBeGreaterThan(10);
      expect(stats.enabledDatasets).toBeGreaterThan(8);
    });

    it('should load enriched metadata for DataDog', () => {
      const datadog = catalog.getDatasetById('datadog');

      expect(datadog).toBeDefined();
      expect(datadog?.name).toBe('Datadog API');
      expect(datadog?.category).toBe('monitoring');
      expect(datadog?.capabilities.query).toBe(true);
      expect(datadog?.capabilities.mutate).toBe(true);
      expect(datadog?.capabilities.aggregate).toBe(true);
      expect(datadog?.capabilities.search).toBe(true);
      expect(datadog?.tags).toContain('monitoring');
      expect(datadog?.tags).toContain('apm');
    });

    it('should load data model for DataDog', () => {
      const datadog = catalog.getDatasetById('datadog', true);

      expect(datadog?.dataModel).toBeDefined();
      expect(datadog?.dataModel?.entities).toContain('metric');
      expect(datadog?.dataModel?.entities).toContain('log');
      expect(datadog?.dataModel?.entities).toContain('trace');
      expect(datadog?.dataModel?.relationships).toBeDefined();
      expect(datadog?.dataModel?.relationships?.length).toBeGreaterThan(0);
    });

    it('should load enriched metadata for GitHub', () => {
      const github = catalog.getDatasetById('github');

      expect(github).toBeDefined();
      expect(github?.name).toBe('GitHub REST API');
      expect(github?.category).toBe('code');
      expect(github?.capabilities.query).toBe(true);
      expect(github?.capabilities.mutate).toBe(true);
      expect(github?.capabilities.search).toBe(true);
      expect(github?.tags).toContain('code');
      expect(github?.tags).toContain('repositories');
    });

    it('should load enriched metadata for CoinGecko', () => {
      const coingecko = catalog.getDatasetById('coingecko');

      expect(coingecko).toBeDefined();
      expect(coingecko?.name).toBe('CoinGecko API');
      expect(coingecko?.category).toBe('finance');
      expect(coingecko?.capabilities.query).toBe(true);
      expect(coingecko?.capabilities.mutate).toBe(false); // Read-only
      expect(coingecko?.capabilities.search).toBe(true);
      expect(coingecko?.tags).toContain('crypto');
      expect(coingecko?.tags).toContain('read-only');
    });

    it('should load enriched metadata for Countries GraphQL', () => {
      const countries = catalog.getDatasetById('countries');

      expect(countries).toBeDefined();
      expect(countries?.name).toBe('Countries GraphQL API');
      expect(countries?.type).toBe('graphql');
      expect(countries?.category).toBe('data');
      expect(countries?.capabilities.query).toBe(true);
      expect(countries?.capabilities.mutate).toBe(false);
      expect(countries?.tags).toContain('graphql');
      expect(countries?.tags).toContain('geo');
    });
  });

  describe('discover_datasets tool', () => {
    it('should discover all available services', async () => {
      const result = await tool.execute({});

      expect(result.success).toBe(true);
      expect(result.total).toBeGreaterThan(8);
      expect(result.datasets).toBeDefined();
      expect(result.datasets.length).toBeGreaterThan(8);
    });

    it('should filter by monitoring category', async () => {
      const result = await tool.execute({ category: 'monitoring' });

      expect(result.success).toBe(true);
      expect(result.total).toBeGreaterThan(0);
      expect(result.datasets.every((d) => d.category === 'monitoring')).toBe(true);

      // Should include DataDog
      const datadog = result.datasets.find((d) => d.id === 'datadog');
      expect(datadog).toBeDefined();
    });

    it('should filter by code category', async () => {
      const result = await tool.execute({ category: 'code' });

      expect(result.success).toBe(true);
      expect(result.total).toBeGreaterThan(0);
      expect(result.datasets.every((d) => d.category === 'code')).toBe(true);

      // Should include GitHub
      const github = result.datasets.find((d) => d.id === 'github');
      expect(github).toBeDefined();
    });

    it('should filter by finance category', async () => {
      const result = await tool.execute({ category: 'finance' });

      expect(result.success).toBe(true);
      expect(result.total).toBeGreaterThan(2);
      expect(result.datasets.every((d) => d.category === 'finance')).toBe(true);

      // Should include CoinGecko, Coinbase, CoinCap, ExchangeRate
      const serviceIds = result.datasets.map((d) => d.id);
      expect(serviceIds).toContain('coingecko');
      expect(serviceIds).toContain('coinbase');
    });

    it('should filter by tags', async () => {
      const result = await tool.execute({ tags: ['crypto'] });

      expect(result.success).toBe(true);
      expect(result.total).toBeGreaterThan(2);
      expect(result.datasets.every((d) => d.tags.includes('crypto'))).toBe(true);
    });

    it('should filter by GraphQL type using tags', async () => {
      const result = await tool.execute({ tags: ['graphql'] });

      expect(result.success).toBe(true);
      expect(result.total).toBeGreaterThan(0);
      expect(result.datasets.every((d) => d.type === 'graphql')).toBe(true);
    });

    it('should include capabilities in response', async () => {
      const result = await tool.execute({ category: 'monitoring' });

      expect(result.success).toBe(true);
      const datadog = result.datasets.find((d) => d.id === 'datadog');

      expect(datadog?.capabilities).toBeDefined();
      expect(datadog?.capabilities.query).toBe(true);
      expect(datadog?.capabilities.aggregate).toBe(true);
      expect(datadog?.capabilities.search).toBe(true);
    });

    it('should exclude query patterns by default', async () => {
      const result = await tool.execute({ category: 'monitoring' });

      expect(result.success).toBe(true);
      const datadog = result.datasets.find((d) => d.id === 'datadog');

      expect(datadog?.queryPatterns).toBeUndefined();
    });

    it('should include query patterns when requested', async () => {
      const result = await tool.execute({
        category: 'monitoring',
        includeExamples: true,
      });

      expect(result.success).toBe(true);
      const datadog = result.datasets.find((d) => d.id === 'datadog');

      expect(datadog?.queryPatterns).toBeDefined();
      expect(datadog?.queryPatterns?.length).toBeGreaterThan(0);
      expect(datadog?.queryPatterns?.[0]).toHaveProperty('id');
      expect(datadog?.queryPatterns?.[0]).toHaveProperty('description');
      expect(datadog?.queryPatterns?.[0]).toHaveProperty('exampleQuery');
    });

    it('should exclude data model by default', async () => {
      const result = await tool.execute({ category: 'monitoring' });

      expect(result.success).toBe(true);
      const datadog = result.datasets.find((d) => d.id === 'datadog');

      expect(datadog?.dataModel).toBeUndefined();
    });

    it('should include data model when requested', async () => {
      const result = await tool.execute({
        category: 'monitoring',
        includeDataModel: true,
      });

      expect(result.success).toBe(true);
      const datadog = result.datasets.find((d) => d.id === 'datadog');

      expect(datadog?.dataModel).toBeDefined();
      expect(datadog?.dataModel?.entities).toBeDefined();
      expect(datadog?.dataModel?.entities.length).toBeGreaterThan(0);
      expect(datadog?.dataModel?.relationships).toBeDefined();
    });

    it('should return datasets with proper status', async () => {
      const result = await tool.execute({});

      expect(result.success).toBe(true);
      expect(result.datasets.every((d) =>
        ['available', 'degraded', 'unavailable'].includes(d.status)
      )).toBe(true);

      // Enabled services should be available
      const enabledDatasets = result.datasets.filter((d) => d.id === 'github' || d.id === 'datadog');
      expect(enabledDatasets.every((d) => d.status === 'available')).toBe(true);
    });

    it('should serialize dates as ISO strings', async () => {
      const result = await tool.execute({ category: 'monitoring' });

      expect(result.success).toBe(true);
      const datadog = result.datasets.find((d) => d.id === 'datadog');

      expect(datadog?.lastChecked).toBeDefined();
      expect(typeof datadog?.lastChecked).toBe('string');
      // Should be valid ISO date string
      expect(new Date(datadog?.lastChecked as string).toISOString()).toBeTruthy();
    });
  });

  describe('Catalog statistics', () => {
    it('should provide accurate statistics', () => {
      const stats = catalog.getStats();

      expect(stats.totalDatasets).toBeGreaterThan(10);
      expect(stats.enabledDatasets).toBeGreaterThan(8);
      expect(stats.categoriesCount).toBeGreaterThan(3);
      expect(stats.tagsCount).toBeGreaterThan(10);
      expect(stats.byType.rest).toBeGreaterThan(8);
      expect(stats.byType.graphql).toBeGreaterThanOrEqual(2);
    });

    it('should have categories for enriched services', () => {
      const categories = catalog.getCategories();

      expect(categories).toContain('monitoring');
      expect(categories).toContain('code');
      expect(categories).toContain('finance');
      expect(categories).toContain('testing');
      expect(categories).toContain('data');
    });

    it('should have all expected tags', () => {
      const tags = catalog.getTags();

      // Should have tags from enriched services
      expect(tags).toContain('monitoring');
      expect(tags).toContain('crypto');
      expect(tags).toContain('code');
      expect(tags).toContain('graphql');
      expect(tags).toContain('testing');
    });
  });
});
