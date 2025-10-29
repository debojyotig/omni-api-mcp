import { describe, it, expect } from '@jest/globals';
import { CapabilityDetector } from '../../../src/services/capability-detector.js';
import type { EnrichedServiceConfig } from '../../../src/types/dataset.js';

describe('CapabilityDetector', () => {
  let detector: CapabilityDetector;

  beforeEach(() => {
    detector = new CapabilityDetector();
  });

  describe('detectCapabilities', () => {
    it('should detect query capability for REST services', () => {
      const config: EnrichedServiceConfig = {
        id: 'test-service',
        name: 'Test Service',
        type: 'rest',
        enabled: true,
        baseUrl: 'https://api.example.com',
      };

      const capabilities = detector.detectCapabilities(config);

      // REST services generally support querying
      expect(capabilities.query).toBe(true);
    });

    it('should detect query capability for GraphQL services', () => {
      const config: EnrichedServiceConfig = {
        id: 'test-graphql',
        name: 'Test GraphQL',
        type: 'graphql',
        enabled: true,
        baseUrl: 'https://api.example.com/graphql',
      };

      const capabilities = detector.detectCapabilities(config);

      // GraphQL services support querying
      expect(capabilities.query).toBe(true);
    });

    it('should detect mutate capability from tags', () => {
      const config: EnrichedServiceConfig = {
        id: 'github',
        name: 'GitHub',
        type: 'rest',
        enabled: true,
        tags: ['code', 'repositories', 'crud'],
      };

      const capabilities = detector.detectCapabilities(config);

      // Services with 'crud' tag support mutations
      expect(capabilities.mutate).toBe(true);
    });

    it('should not detect mutate capability for read-only services', () => {
      const config: EnrichedServiceConfig = {
        id: 'coinbase',
        name: 'Coinbase Public API',
        type: 'rest',
        enabled: true,
        tags: ['crypto', 'market', 'read-only'],
      };

      const capabilities = detector.detectCapabilities(config);

      // Read-only services don't support mutations
      expect(capabilities.mutate).toBe(false);
    });

    it('should detect aggregate capability from tags', () => {
      const config: EnrichedServiceConfig = {
        id: 'datadog',
        name: 'Datadog',
        type: 'rest',
        enabled: true,
        tags: ['monitoring', 'metrics', 'aggregation'],
      };

      const capabilities = detector.detectCapabilities(config);

      // Services with 'aggregation' or 'metrics' tags support aggregation
      expect(capabilities.aggregate).toBe(true);
    });

    it('should detect search capability from tags', () => {
      const config: EnrichedServiceConfig = {
        id: 'github',
        name: 'GitHub',
        type: 'rest',
        enabled: true,
        tags: ['code', 'repositories', 'search'],
      };

      const capabilities = detector.detectCapabilities(config);

      // Services with 'search' tag support search
      expect(capabilities.search).toBe(true);
    });

    it('should detect streaming capability from tags', () => {
      const config: EnrichedServiceConfig = {
        id: 'kafka',
        name: 'Kafka',
        type: 'rest',
        enabled: true,
        tags: ['streaming', 'events'],
      };

      const capabilities = detector.detectCapabilities(config);

      // Services with 'streaming' tag support streaming
      expect(capabilities.stream).toBe(true);
    });

    it('should use explicit capabilities if provided in config', () => {
      const config: EnrichedServiceConfig = {
        id: 'custom',
        name: 'Custom Service',
        type: 'rest',
        enabled: true,
        capabilities: {
          query: true,
          mutate: false,
          aggregate: true,
          stream: false,
          search: true,
        },
      };

      const capabilities = detector.detectCapabilities(config);

      // Should return the explicit capabilities
      expect(capabilities).toEqual({
        query: true,
        mutate: false,
        aggregate: true,
        stream: false,
        search: true,
      });
    });

    it('should detect multiple capabilities from description', () => {
      const config: EnrichedServiceConfig = {
        id: 'datadog',
        name: 'Datadog',
        type: 'rest',
        enabled: true,
        description:
          'Monitoring platform with metrics, logs, traces, and aggregation. Supports search and filtering.',
      };

      const capabilities = detector.detectCapabilities(config);

      // Should detect from description keywords
      expect(capabilities.query).toBe(true);
      expect(capabilities.aggregate).toBe(true);
      expect(capabilities.search).toBe(true);
    });

    it('should return default capabilities for minimal config', () => {
      const config: EnrichedServiceConfig = {
        id: 'minimal',
        name: 'Minimal Service',
        type: 'rest',
        enabled: true,
      };

      const capabilities = detector.detectCapabilities(config);

      // Should have sensible defaults
      expect(capabilities.query).toBe(true); // REST services can query
      expect(capabilities.mutate).toBe(false); // Assume read-only by default
      expect(capabilities.aggregate).toBe(false);
      expect(capabilities.stream).toBe(false);
      expect(capabilities.search).toBe(false);
    });

    it('should detect GraphQL mutation capability from description', () => {
      const config: EnrichedServiceConfig = {
        id: 'graphql-api',
        name: 'GraphQL API',
        type: 'graphql',
        enabled: true,
        description: 'GraphQL API with queries and mutations',
      };

      const capabilities = detector.detectCapabilities(config);

      expect(capabilities.query).toBe(true);
      expect(capabilities.mutate).toBe(true);
    });
  });

  describe('hasQueryCapability', () => {
    it('should return true for REST services', () => {
      const config: EnrichedServiceConfig = {
        id: 'rest-api',
        name: 'REST API',
        type: 'rest',
        enabled: true,
      };

      // @ts-ignore - Testing private method
      expect(detector['hasQueryCapability'](config)).toBe(true);
    });

    it('should return true for GraphQL services', () => {
      const config: EnrichedServiceConfig = {
        id: 'graphql-api',
        name: 'GraphQL API',
        type: 'graphql',
        enabled: true,
      };

      // @ts-ignore - Testing private method
      expect(detector['hasQueryCapability'](config)).toBe(true);
    });
  });

  describe('hasMutateCapability', () => {
    it('should detect mutate from crud tag', () => {
      const config: EnrichedServiceConfig = {
        id: 'service',
        name: 'Service',
        type: 'rest',
        enabled: true,
        tags: ['crud'],
      };

      // @ts-ignore - Testing private method
      expect(detector['hasMutateCapability'](config)).toBe(true);
    });

    it('should detect mutate from write tag', () => {
      const config: EnrichedServiceConfig = {
        id: 'service',
        name: 'Service',
        type: 'rest',
        enabled: true,
        tags: ['write'],
      };

      // @ts-ignore - Testing private method
      expect(detector['hasMutateCapability'](config)).toBe(true);
    });

    it('should return false for read-only tag', () => {
      const config: EnrichedServiceConfig = {
        id: 'service',
        name: 'Service',
        type: 'rest',
        enabled: true,
        tags: ['read-only'],
      };

      // @ts-ignore - Testing private method
      expect(detector['hasMutateCapability'](config)).toBe(false);
    });

    it('should detect mutate from description', () => {
      const config: EnrichedServiceConfig = {
        id: 'service',
        name: 'Service',
        type: 'rest',
        enabled: true,
        description: 'API that supports create, update, and delete operations',
      };

      // @ts-ignore - Testing private method
      expect(detector['hasMutateCapability'](config)).toBe(true);
    });
  });

  describe('hasAggregateCapability', () => {
    it('should detect aggregate from metrics tag', () => {
      const config: EnrichedServiceConfig = {
        id: 'service',
        name: 'Service',
        type: 'rest',
        enabled: true,
        tags: ['metrics'],
      };

      // @ts-ignore - Testing private method
      expect(detector['hasAggregateCapability'](config)).toBe(true);
    });

    it('should detect aggregate from aggregation tag', () => {
      const config: EnrichedServiceConfig = {
        id: 'service',
        name: 'Service',
        type: 'rest',
        enabled: true,
        tags: ['aggregation'],
      };

      // @ts-ignore - Testing private method
      expect(detector['hasAggregateCapability'](config)).toBe(true);
    });
  });

  describe('hasStreamCapability', () => {
    it('should detect stream from streaming tag', () => {
      const config: EnrichedServiceConfig = {
        id: 'service',
        name: 'Service',
        type: 'rest',
        enabled: true,
        tags: ['streaming'],
      };

      // @ts-ignore - Testing private method
      expect(detector['hasStreamCapability'](config)).toBe(true);
    });

    it('should detect stream from events tag', () => {
      const config: EnrichedServiceConfig = {
        id: 'service',
        name: 'Service',
        type: 'rest',
        enabled: true,
        tags: ['events', 'realtime'],
      };

      // @ts-ignore - Testing private method
      expect(detector['hasStreamCapability'](config)).toBe(true);
    });
  });

  describe('hasSearchCapability', () => {
    it('should detect search from search tag', () => {
      const config: EnrichedServiceConfig = {
        id: 'service',
        name: 'Service',
        type: 'rest',
        enabled: true,
        tags: ['search'],
      };

      // @ts-ignore - Testing private method
      expect(detector['hasSearchCapability'](config)).toBe(true);
    });

    it('should detect search from description', () => {
      const config: EnrichedServiceConfig = {
        id: 'service',
        name: 'Service',
        type: 'rest',
        enabled: true,
        description: 'API with powerful search and filtering capabilities',
      };

      // @ts-ignore - Testing private method
      expect(detector['hasSearchCapability'](config)).toBe(true);
    });
  });
});
