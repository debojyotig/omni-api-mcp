/**
 * Unit tests for SQLitePatternStore
 */

import * as fs from 'fs';
import * as path from 'path';
import { SQLitePatternStore } from '../../../src/storage/stores/sqlite-store';
import type { APIPattern, PatternUsage } from '../../../src/types/pattern';

const TEST_DIR = path.join(__dirname, '../../.test-data/sqlite-store');
const TEST_DB = path.join(TEST_DIR, 'patterns-test.db');

describe('SQLitePatternStore', () => {
  let store: SQLitePatternStore;

  beforeEach(async () => {
    // Ensure clean slate
    try {
      if (fs.existsSync(TEST_DB)) {
        fs.unlinkSync(TEST_DB);
      }
    } catch (error) {
      // Ignore
    }

    // Ensure directory exists
    if (!fs.existsSync(TEST_DIR)) {
      fs.mkdirSync(TEST_DIR, { recursive: true });
    }

    store = new SQLitePatternStore(TEST_DB);
    await store.initialize();
  });

  afterEach(async () => {
    try {
      await store.close();
    } catch (error) {
      // Ignore close errors
    }

    // Give time for file system operations to complete
    await new Promise(resolve => setTimeout(resolve, 10));

    // Clean up test directory
    try {
      if (fs.existsSync(TEST_DIR)) {
        fs.rmSync(TEST_DIR, { recursive: true, force: true });
      }
    } catch (error) {
      // Ignore cleanup errors
    }
  });

  describe('Initialization', () => {
    it('should create database file if not exists', async () => {
      const newStore = new SQLitePatternStore(path.join(TEST_DIR, 'new-patterns.db'));
      await newStore.initialize();

      const patterns = await newStore.getAllPatterns();
      expect(patterns).toEqual([]);

      await newStore.close();
    });

    it('should load existing database', async () => {
      // Save a pattern
      const pattern = createTestPattern('test-1', 'Test Pattern 1');
      await store.savePattern(pattern);
      await store.close();

      // Wait for file system to settle
      await new Promise(resolve => setTimeout(resolve, 50));

      // Create new store instance with same file
      const newStore = new SQLitePatternStore(TEST_DB);
      await newStore.initialize();

      const loaded = await newStore.getPattern('test-1');
      expect(loaded).toEqual(pattern);

      await newStore.close();
    });

    it('should throw error if not initialized', async () => {
      const uninitializedStore = new SQLitePatternStore(path.join(TEST_DIR, 'uninitialized.db'));

      await expect(uninitializedStore.getPattern('test')).rejects.toThrow(
        'SQLitePatternStore not initialized'
      );
    });
  });

  describe('savePattern', () => {
    it('should save new pattern', async () => {
      const pattern = createTestPattern('pattern-1', 'My Pattern');

      await store.savePattern(pattern);

      const retrieved = await store.getPattern('pattern-1');
      expect(retrieved).toEqual(pattern);
    });

    it('should update existing pattern', async () => {
      const pattern = createTestPattern('pattern-1', 'Original');
      await store.savePattern(pattern);

      const updated = { ...pattern, name: 'Updated' };
      await store.savePattern(updated);

      const retrieved = await store.getPattern('pattern-1');
      expect(retrieved?.name).toBe('Updated');
    });
  });

  describe('getPattern', () => {
    it('should return pattern by ID', async () => {
      const pattern = createTestPattern('test-id', 'Test');
      await store.savePattern(pattern);

      const result = await store.getPattern('test-id');
      expect(result).toEqual(pattern);
    });

    it('should return null for non-existent pattern', async () => {
      const result = await store.getPattern('non-existent');
      expect(result).toBeNull();
    });
  });

  describe('searchPatterns', () => {
    beforeEach(async () => {
      // Create test patterns
      await store.savePattern(createTestPattern('rest-1', 'REST Pattern 1', 'orders', 'rest', ['orders', 'api']));
      await store.savePattern(createTestPattern('rest-2', 'REST Pattern 2', 'orders', 'rest', ['orders']));
      await store.savePattern(createTestPattern('graphql-1', 'GraphQL Pattern 1', 'members', 'graphql', ['members', 'api']));
      await store.savePattern(createTestPattern('graphql-2', 'GraphQL Pattern 2', 'members', 'graphql', ['members']));
    });

    it('should search by service', async () => {
      const results = await store.searchPatterns({ service: 'orders' });
      expect(results).toHaveLength(2);
      expect(results.every(p => p.service === 'orders')).toBe(true);
    });

    it('should search by API type', async () => {
      const results = await store.searchPatterns({ apiType: 'graphql' });
      expect(results).toHaveLength(2);
      expect(results.every(p => p.apiType === 'graphql')).toBe(true);
    });

    it('should search by name (case-insensitive partial match)', async () => {
      const results = await store.searchPatterns({ name: 'graphql' });
      expect(results).toHaveLength(2);
      expect(results.every(p => p.name.toLowerCase().includes('graphql'))).toBe(true);
    });

    it('should search by tags', async () => {
      const results = await store.searchPatterns({ tags: ['api'] });
      expect(results).toHaveLength(2);
      expect(results.every(p => p.tags.includes('api'))).toBe(true);
    });

    it('should combine multiple filters', async () => {
      const results = await store.searchPatterns({
        service: 'orders',
        apiType: 'rest',
        tags: ['orders'],
      });
      expect(results).toHaveLength(2);
      expect(results.every(p => p.service === 'orders' && p.apiType === 'rest')).toBe(true);
    });

    it('should apply limit', async () => {
      const results = await store.searchPatterns({ limit: 2 });
      expect(results).toHaveLength(2);
    });

    it('should sort by last used (most recent first)', async () => {
      // Update last used on one pattern
      const pattern = await store.getPattern('rest-2');
      if (pattern) {
        pattern.metadata.lastUsed = new Date(Date.now() + 10000).toISOString();
        await store.savePattern(pattern);
      }

      const results = await store.searchPatterns({});
      expect(results[0].id).toBe('rest-2');
    });
  });

  describe('getPatternsByService', () => {
    it('should get all patterns for a service', async () => {
      await store.savePattern(createTestPattern('p1', 'P1', 'service1'));
      await store.savePattern(createTestPattern('p2', 'P2', 'service1'));
      await store.savePattern(createTestPattern('p3', 'P3', 'service2'));

      const results = await store.getPatternsByService('service1');
      expect(results).toHaveLength(2);
      expect(results.every(p => p.service === 'service1')).toBe(true);
    });
  });

  describe('deletePattern', () => {
    it('should delete existing pattern', async () => {
      const pattern = createTestPattern('delete-me', 'Delete');
      await store.savePattern(pattern);

      const deleted = await store.deletePattern('delete-me');
      expect(deleted).toBe(true);

      const retrieved = await store.getPattern('delete-me');
      expect(retrieved).toBeNull();
    });

    it('should return false for non-existent pattern', async () => {
      const deleted = await store.deletePattern('non-existent');
      expect(deleted).toBe(false);
    });

    it('should cascade delete usage history', async () => {
      const pattern = createTestPattern('cascade-test', 'Cascade');
      await store.savePattern(pattern);

      await store.recordUsage({
        patternId: 'cascade-test',
        timestamp: new Date().toISOString(),
        success: true,
        responseTime: 100,
      });

      await store.deletePattern('cascade-test');

      // Usage history should be empty for this pattern
      const history = await store.getUsageHistory();
      expect(history.every(h => h.patternId !== 'cascade-test')).toBe(true);
    });
  });

  describe('recordUsage', () => {
    it('should record pattern usage', async () => {
      const pattern = createTestPattern('usage-test', 'Usage Test');
      await store.savePattern(pattern);

      const usage: PatternUsage = {
        patternId: 'usage-test',
        timestamp: new Date().toISOString(),
        success: true,
        responseTime: 150,
      };

      await store.recordUsage(usage);

      const history = await store.getUsageHistory();
      expect(history).toHaveLength(1);
      expect(history[0].patternId).toBe('usage-test');
      expect(history[0].success).toBe(true);
    });

    it('should update pattern metadata on usage', async () => {
      const pattern = createTestPattern('meta-test', 'Meta Test');
      await store.savePattern(pattern);

      await store.recordUsage({
        patternId: 'meta-test',
        timestamp: new Date().toISOString(),
        success: true,
        responseTime: 100,
      });

      const updated = await store.getPattern('meta-test');
      expect(updated?.metadata.successCount).toBe(1);
      expect(updated?.metadata.avgResponseTime).toBe(100);
    });

    it('should record error in usage history', async () => {
      const pattern = createTestPattern('error-test', 'Error Test');
      await store.savePattern(pattern);

      await store.recordUsage({
        patternId: 'error-test',
        timestamp: new Date().toISOString(),
        success: false,
        responseTime: 50,
        error: 'Connection timeout',
      });

      const history = await store.getUsageHistory();
      expect(history[0].success).toBe(false);
      expect(history[0].error).toBe('Connection timeout');
    });

    it('should limit usage history to 1000 records', async () => {
      const pattern = createTestPattern('history-test', 'History Test');
      await store.savePattern(pattern);

      // Record 1100 usages
      for (let i = 0; i < 1100; i++) {
        await store.recordUsage({
          patternId: 'history-test',
          timestamp: new Date(Date.now() + i).toISOString(),
          success: true,
          responseTime: 100,
        });
      }

      const history = await store.getUsageHistory();
      expect(history.length).toBeLessThanOrEqual(1000);
    });
  });

  describe('updateMetadata', () => {
    it('should update success count and avg response time', async () => {
      const pattern = createTestPattern('update-test', 'Update Test');
      await store.savePattern(pattern);

      await store.updateMetadata('update-test', true, 100);
      await store.updateMetadata('update-test', true, 200);

      const updated = await store.getPattern('update-test');
      expect(updated?.metadata.successCount).toBe(2);
      expect(updated?.metadata.avgResponseTime).toBe(150);
    });

    it('should update failure count', async () => {
      const pattern = createTestPattern('fail-test', 'Fail Test');
      await store.savePattern(pattern);

      await store.updateMetadata('fail-test', false, 100);

      const updated = await store.getPattern('fail-test');
      expect(updated?.metadata.failureCount).toBe(1);
      expect(updated?.metadata.successCount).toBe(0);
    });

    it('should update last used timestamp', async () => {
      const pattern = createTestPattern('time-test', 'Time Test');
      const originalTime = pattern.metadata.lastUsed;
      await store.savePattern(pattern);

      // Wait a bit
      await new Promise(resolve => setTimeout(resolve, 10));

      await store.updateMetadata('time-test', true, 100);

      const updated = await store.getPattern('time-test');
      expect(updated?.metadata.lastUsed).not.toBe(originalTime);
    });
  });

  describe('getAllPatterns', () => {
    it('should return all patterns', async () => {
      await store.savePattern(createTestPattern('p1', 'P1'));
      await store.savePattern(createTestPattern('p2', 'P2'));
      await store.savePattern(createTestPattern('p3', 'P3'));

      const all = await store.getAllPatterns();
      expect(all).toHaveLength(3);
    });

    it('should return empty array if no patterns', async () => {
      const all = await store.getAllPatterns();
      expect(all).toEqual([]);
    });
  });

  describe('clear', () => {
    it('should clear all patterns and usage history', async () => {
      await store.savePattern(createTestPattern('p1', 'P1'));
      await store.savePattern(createTestPattern('p2', 'P2'));
      await store.recordUsage({
        patternId: 'p1',
        timestamp: new Date().toISOString(),
        success: true,
        responseTime: 100,
      });

      await store.clear();

      const patterns = await store.getAllPatterns();
      const history = await store.getUsageHistory();

      expect(patterns).toEqual([]);
      expect(history).toEqual([]);
    });
  });
});

/**
 * Helper function to create test patterns
 */
function createTestPattern(
  id: string,
  name: string,
  service: string = 'test-service',
  apiType: 'rest' | 'graphql' = 'rest',
  tags: string[] = ['test']
): APIPattern {
  return {
    id,
    name,
    description: `Description for ${name}`,
    service,
    apiType,
    pattern: {
      method: 'GET',
      path: '/api/test',
      expectedStatus: 200,
    },
    tags,
    metadata: {
      createdAt: new Date().toISOString(),
      lastUsed: new Date().toISOString(),
      successCount: 0,
      failureCount: 0,
      avgResponseTime: 0,
    },
  };
}
