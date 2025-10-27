/**
 * Tests for KnowledgeBaseLoader
 *
 * Following TDD approach: write tests first, then implement to make them pass
 */

import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import * as path from 'path';
import * as fs from 'fs';
import { KnowledgeBaseLoader } from '../../../src/sme/loader.js';
import {
  KnowledgeBase,
  ServiceMetadata,
  EndpointSpec,
  QueryLanguage,
  FilterPattern,
  UseCase,
} from '../../../src/sme/types.js';

describe('KnowledgeBaseLoader', () => {
  let loader: KnowledgeBaseLoader;
  const knowledgeBasePath = path.join(__dirname, '../../../knowledge');
  const testKnowledgeBasePath = path.join(__dirname, './test-kb');

  beforeEach(() => {
    loader = new KnowledgeBaseLoader(knowledgeBasePath);
  });

  afterEach(() => {
    // Clear cache between tests
    loader.clearCache();
  });

  // ==========================================================================
  // Basic Loading Tests
  // ==========================================================================

  describe('loadService', () => {
    it('should successfully load the DataDog knowledge base', async () => {
      const kb = await loader.loadService('datadog');

      expect(kb).toBeDefined();
      expect(kb.service).toBeDefined();
      expect(kb.service.id).toBe('datadog');
      expect(kb.service.name).toBe('DataDog');
      expect(kb.endpoints).toBeInstanceOf(Array);
      expect(kb.endpoints.length).toBeGreaterThan(0);
      expect(kb.queryLanguages).toBeDefined();
      expect(kb.filterPatterns).toBeDefined();
      expect(kb.useCases).toBeInstanceOf(Array);
    });

    it('should load all required knowledge base files', async () => {
      const kb = await loader.loadService('datadog');

      // Service metadata
      expect(kb.service.id).toBe('datadog');
      expect(kb.service.authentication).toBeDefined();
      expect(kb.service.rate_limiting).toBeDefined();

      // Endpoints
      expect(kb.endpoints.length).toBeGreaterThan(0);
      expect(kb.endpoints[0]).toHaveProperty('id');
      expect(kb.endpoints[0]).toHaveProperty('method');
      expect(kb.endpoints[0]).toHaveProperty('path');

      // Query languages
      expect(Object.keys(kb.queryLanguages)).toContain('metrics');

      // Filter patterns
      expect(Object.keys(kb.filterPatterns).length).toBeGreaterThan(0);

      // Use cases
      expect(kb.useCases.length).toBeGreaterThan(0);
      expect(kb.useCases[0]).toHaveProperty('id');
      expect(kb.useCases[0]).toHaveProperty('name');
    });

    it('should throw error for non-existent service', async () => {
      await expect(loader.loadService('nonexistent')).rejects.toThrow();
    });

    it('should throw error with descriptive message for missing files', async () => {
      await expect(loader.loadService('nonexistent')).rejects.toThrow(
        /service.yaml/i
      );
    });
  });

  // ==========================================================================
  // Structure Validation Tests
  // ==========================================================================

  describe('Service Metadata Validation', () => {
    it('should validate service metadata structure', async () => {
      const kb = await loader.loadService('datadog');
      const service = kb.service;

      expect(service.id).toBe('datadog');
      expect(service.name).toBe('DataDog');
      expect(service.description).toBeTruthy();
      expect(service.documentation).toBeTruthy();
      expect(service.versions).toBeInstanceOf(Array);
      expect(service.versions.length).toBeGreaterThan(0);
    });

    it('should validate authentication configuration', async () => {
      const kb = await loader.loadService('datadog');
      const auth = kb.service.authentication;

      expect(auth.type).toBe('headers');
      expect(auth.required).toBeInstanceOf(Array);
      expect(auth.required.length).toBeGreaterThan(0);
      expect(auth.required[0]).toHaveProperty('name');
      expect(auth.required[0]).toHaveProperty('description');
    });

    it('should validate rate limiting configuration', async () => {
      const kb = await loader.loadService('datadog');
      const rateLimit = kb.service.rate_limiting;

      expect(rateLimit.default_limit).toBeGreaterThan(0);
      expect(rateLimit.window).toBeGreaterThan(0);
      expect(rateLimit.headers).toBeDefined();
      expect(rateLimit.headers.limit).toBeTruthy();
      expect(rateLimit.headers.remaining).toBeTruthy();
      expect(rateLimit.headers.reset).toBeTruthy();
    });
  });

  describe('Endpoints Validation', () => {
    it('should load and validate endpoint specifications', async () => {
      const kb = await loader.loadService('datadog');
      const endpoint = kb.endpoints[0];

      expect(endpoint.id).toBeTruthy();
      expect(endpoint.method).toMatch(/^(GET|POST|PUT|DELETE|PATCH)$/);
      expect(endpoint.path).toMatch(/^\/api\//);
      expect(endpoint.category).toBeTruthy();
      expect(endpoint.description).toBeTruthy();
    });

    it('should have at least one metrics endpoint', async () => {
      const kb = await loader.loadService('datadog');
      const metricsEndpoints = kb.endpoints.filter(
        (e) => e.category === 'metrics'
      );

      expect(metricsEndpoints.length).toBeGreaterThan(0);
    });

    it('should have at least one APM endpoint', async () => {
      const kb = await loader.loadService('datadog');
      const apmEndpoints = kb.endpoints.filter((e) => e.category === 'apm');

      expect(apmEndpoints.length).toBeGreaterThan(0);
    });
  });

  describe('Query Language Validation', () => {
    it('should load metrics query language', async () => {
      const kb = await loader.loadService('datadog');
      const metricsQL = kb.queryLanguages['metrics'];

      expect(metricsQL).toBeDefined();
      expect(metricsQL.name).toBeTruthy();
      expect(metricsQL.description).toBeTruthy();
    });

    it('should have aggregation functions for metrics', async () => {
      const kb = await loader.loadService('datadog');
      const metricsQL = kb.queryLanguages['metrics'];

      expect(metricsQL.aggregation_functions).toBeDefined();
      expect(metricsQL.aggregation_functions!.length).toBeGreaterThan(0);

      const funcNames = metricsQL.aggregation_functions!.map((f) => f.name);
      expect(funcNames).toContain('avg');
      expect(funcNames).toContain('sum');
      expect(funcNames).toContain('max');
    });

    it('should load APM query language', async () => {
      const kb = await loader.loadService('datadog');
      const apmQL = kb.queryLanguages['apm_traces'];

      expect(apmQL).toBeDefined();
      expect(apmQL.name).toBeTruthy();
    });

    it('should have comparison operators for APM', async () => {
      const kb = await loader.loadService('datadog');
      const apmQL = kb.queryLanguages['apm_traces'];

      expect(apmQL.comparison_operators).toBeDefined();
      expect(apmQL.comparison_operators!.length).toBeGreaterThan(0);

      const operators = apmQL.comparison_operators!.map((op) => op.operator);
      expect(operators).toContain(':');
      expect(operators).toContain(':>');
      expect(operators).toContain(':>=');
    });
  });

  describe('Filter Patterns Validation', () => {
    it('should load filter patterns', async () => {
      const kb = await loader.loadService('datadog');

      expect(Object.keys(kb.filterPatterns).length).toBeGreaterThan(0);
    });

    it('should have basic filter patterns', async () => {
      const kb = await loader.loadService('datadog');

      expect(kb.filterPatterns['by_service']).toBeDefined();
      expect(kb.filterPatterns['by_environment']).toBeDefined();
    });

    it('should validate filter pattern structure', async () => {
      const kb = await loader.loadService('datadog');
      const pattern = kb.filterPatterns['by_service'];

      expect(pattern.category).toBeTruthy();
      expect(pattern.description).toBeTruthy();
      expect(pattern.syntax).toBeTruthy();
      expect(pattern.examples).toBeInstanceOf(Array);
      expect(pattern.examples.length).toBeGreaterThan(0);
    });

    it('should have HTTP filter patterns', async () => {
      const kb = await loader.loadService('datadog');

      expect(kb.filterPatterns['by_http_status']).toBeDefined();
    });
  });

  describe('Use Cases Validation', () => {
    it('should load use case examples', async () => {
      const kb = await loader.loadService('datadog');

      expect(kb.useCases.length).toBeGreaterThan(0);
    });

    it('should validate use case structure', async () => {
      const kb = await loader.loadService('datadog');
      const useCase = kb.useCases[0];

      expect(useCase.id).toBeTruthy();
      expect(useCase.name).toBeTruthy();
      expect(useCase.category).toBeTruthy();
      expect(useCase.description).toBeTruthy();
      expect(useCase.endpoints).toBeInstanceOf(Array);
      expect(useCase.endpoints.length).toBeGreaterThan(0);
    });

    it('should have error monitoring use cases', async () => {
      const kb = await loader.loadService('datadog');
      const errorCases = kb.useCases.filter(
        (uc) => uc.category.toLowerCase().includes('error')
      );

      expect(errorCases.length).toBeGreaterThan(0);
    });
  });

  // ==========================================================================
  // Schema Loading Tests
  // ==========================================================================

  describe('JSON Schema Loading', () => {
    it('should load JSON schemas from schemas directory', async () => {
      const kb = await loader.loadService('datadog');

      expect(kb.schemas).toBeDefined();
      expect(Object.keys(kb.schemas).length).toBeGreaterThan(0);
    });

    it('should load timeseries request schema', async () => {
      const kb = await loader.loadService('datadog');

      expect(kb.schemas['timeseries-request']).toBeDefined();
    });

    it('should load spans search schema', async () => {
      const kb = await loader.loadService('datadog');

      expect(kb.schemas['spans-search']).toBeDefined();
    });
  });

  // ==========================================================================
  // Caching Tests
  // ==========================================================================

  describe('Caching', () => {
    it('should cache loaded knowledge bases', async () => {
      const kb1 = await loader.loadService('datadog');
      const kb2 = await loader.loadService('datadog');

      // Should return the same cached instance
      expect(kb1).toBe(kb2);
    });

    it('should return cached result on second load', async () => {
      const start1 = Date.now();
      await loader.loadService('datadog');
      const duration1 = Date.now() - start1;

      const start2 = Date.now();
      await loader.loadService('datadog');
      const duration2 = Date.now() - start2;

      // Second load should be significantly faster
      expect(duration2).toBeLessThan(duration1 / 2);
    });

    it('should clear cache when requested', async () => {
      const kb1 = await loader.loadService('datadog');
      loader.clearCache();
      const kb2 = await loader.loadService('datadog');

      // Should be different instances after cache clear
      expect(kb1).not.toBe(kb2);
    });

    it('should have a method to check if service is cached', () => {
      expect(loader.isCached('datadog')).toBe(false);
    });

    it('should report service as cached after loading', async () => {
      await loader.loadService('datadog');
      expect(loader.isCached('datadog')).toBe(true);
    });
  });

  // ==========================================================================
  // Error Handling Tests
  // ==========================================================================

  describe('Error Handling', () => {
    it('should handle missing service.yaml gracefully', async () => {
      await expect(
        loader.loadService('missing-service')
      ).rejects.toThrow();
    });

    it('should handle invalid YAML syntax', async () => {
      // Create a test directory with invalid YAML
      const testPath = path.join(testKnowledgeBasePath, 'invalid');
      fs.mkdirSync(testPath, { recursive: true });
      fs.writeFileSync(
        path.join(testPath, 'service.yaml'),
        'invalid: yaml: content: [[[['
      );

      const testLoader = new KnowledgeBaseLoader(testKnowledgeBasePath);
      await expect(testLoader.loadService('invalid')).rejects.toThrow();

      // Cleanup
      fs.rmSync(testKnowledgeBasePath, { recursive: true, force: true });
    });

    it('should provide helpful error messages', async () => {
      try {
        await loader.loadService('nonexistent');
        fail('Should have thrown an error');
      } catch (error: any) {
        expect(error.message).toMatch(/service\.yaml|knowledge base|not found/i);
      }
    });
  });

  // ==========================================================================
  // File Type Tests
  // ==========================================================================

  describe('File Type Support', () => {
    it('should load YAML files correctly', async () => {
      const kb = await loader.loadService('datadog');

      // All main files are YAML
      expect(kb.service).toBeDefined();
      expect(kb.endpoints).toBeDefined();
      expect(kb.filterPatterns).toBeDefined();
    });

    it('should load JSON files correctly', async () => {
      const kb = await loader.loadService('datadog');

      // Schemas are JSON
      expect(kb.schemas).toBeDefined();
      expect(Object.keys(kb.schemas).length).toBeGreaterThan(0);
    });
  });

  // ==========================================================================
  // Additional Coverage Tests
  // ==========================================================================

  describe('Additional Coverage', () => {
    it('should expose loaded service IDs', async () => {
      await loader.loadService('datadog');

      const loadedServices = loader.getLoadedServices();
      expect(loadedServices).toContain('datadog');
    });

    it('should handle multiple service loads', async () => {
      const kb = await loader.loadService('datadog');

      expect(loader.getLoadedServices().length).toBe(1);
      expect(kb.service.id).toBe('datadog');
    });

    it('should validate all required fields are present', async () => {
      const kb = await loader.loadService('datadog');

      // Service required fields
      expect(kb.service.id).toBeTruthy();
      expect(kb.service.name).toBeTruthy();
      expect(kb.service.description).toBeTruthy();
      expect(kb.service.documentation).toBeTruthy();
      expect(kb.service.versions).toBeDefined();
      expect(kb.service.authentication).toBeDefined();
      expect(kb.service.rate_limiting).toBeDefined();
    });
  });
});
