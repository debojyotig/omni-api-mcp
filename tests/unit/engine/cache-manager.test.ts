/**
 * CacheManager tests
 */

import { CacheManager, CacheType } from '../../../src/engine/cache-manager.js';

describe('CacheManager', () => {
  let cacheManager: CacheManager;

  beforeEach(() => {
    cacheManager = CacheManager.create();
  });

  afterEach(async () => {
    await cacheManager.clear();
  });

  describe('basic operations', () => {
    it('should set and get a value', async () => {
      await cacheManager.set('test-key', 'test-value');
      const value = await cacheManager.get('test-key');
      expect(value).toBe('test-value');
    });

    it('should return undefined for non-existent key', async () => {
      const value = await cacheManager.get('non-existent');
      expect(value).toBeUndefined();
    });

    it('should cache objects', async () => {
      const obj = { foo: 'bar', baz: 123 };
      await cacheManager.set('object-key', obj);
      const cached = await cacheManager.get('object-key');
      expect(cached).toEqual(obj);
    });

    it('should cache arrays', async () => {
      const arr = [1, 2, 3, 'test'];
      await cacheManager.set('array-key', arr);
      const cached = await cacheManager.get('array-key');
      expect(cached).toEqual(arr);
    });

    it('should check if key exists', async () => {
      await cacheManager.set('exists-key', 'value');
      const exists = await cacheManager.has('exists-key');
      const notExists = await cacheManager.has('not-exists');

      expect(exists).toBe(true);
      expect(notExists).toBe(false);
    });
  });

  describe('TTL management', () => {
    it('should expire cache after TTL', async () => {
      // Set with 100ms TTL
      await cacheManager.set('ttl-key', 'value', CacheType.DEFAULT, 100);

      // Should exist immediately
      const immediate = await cacheManager.get('ttl-key');
      expect(immediate).toBe('value');

      // Wait for expiration
      await new Promise(resolve => setTimeout(resolve, 150));

      // Should be expired
      const expired = await cacheManager.get('ttl-key');
      expect(expired).toBeUndefined();
    });

    it('should use schema TTL (1 hour)', async () => {
      const ttl = cacheManager.getTTL(CacheType.SCHEMA);
      expect(ttl).toBe(3600000); // 1 hour
    });

    it('should use discovery TTL (30 minutes)', async () => {
      const ttl = cacheManager.getTTL(CacheType.DISCOVERY);
      expect(ttl).toBe(1800000); // 30 minutes
    });

    it('should use pattern TTL (5 minutes)', async () => {
      const ttl = cacheManager.getTTL(CacheType.PATTERN);
      expect(ttl).toBe(300000); // 5 minutes
    });

    it('should use default TTL (5 minutes)', async () => {
      const ttl = cacheManager.getTTL(CacheType.DEFAULT);
      expect(ttl).toBe(300000); // 5 minutes
    });

    it('should allow custom TTL override', async () => {
      await cacheManager.set('custom-ttl', 'value', CacheType.DEFAULT, 50);

      const immediate = await cacheManager.get('custom-ttl');
      expect(immediate).toBe('value');

      await new Promise(resolve => setTimeout(resolve, 100));

      const expired = await cacheManager.get('custom-ttl');
      expect(expired).toBeUndefined();
    });

    it('should allow updating TTL for cache type', async () => {
      cacheManager.setTTL(CacheType.DEFAULT, 1000);
      const ttl = cacheManager.getTTL(CacheType.DEFAULT);
      expect(ttl).toBe(1000);
    });
  });

  describe('custom TTL configuration', () => {
    it('should accept custom TTLs at creation', async () => {
      const customCache = CacheManager.create( {
        [CacheType.SCHEMA]: 5000,
        [CacheType.PATTERN]: 1000,
      });

      expect(customCache.getTTL(CacheType.SCHEMA)).toBe(5000);
      expect(customCache.getTTL(CacheType.PATTERN)).toBe(1000);
      expect(customCache.getTTL(CacheType.DISCOVERY)).toBe(1800000); // Default

      await customCache.clear();
    });
  });

  describe('delete and invalidate', () => {
    it('should delete a key', async () => {
      await cacheManager.set('delete-key', 'value');
      await cacheManager.delete('delete-key');

      const value = await cacheManager.get('delete-key');
      expect(value).toBeUndefined();
    });

    it('should invalidate a key (alias for delete)', async () => {
      await cacheManager.set('invalidate-key', 'value');
      await cacheManager.invalidate('invalidate-key');

      const value = await cacheManager.get('invalidate-key');
      expect(value).toBeUndefined();
    });

    it('should invalidate keys matching pattern', async () => {
      await cacheManager.set('schema:orders', 'schema1');
      await cacheManager.set('schema:catalog', 'schema2');
      await cacheManager.set('pattern:search', 'pattern1');

      await cacheManager.invalidatePattern('schema:');

      const schema1 = await cacheManager.get('schema:orders');
      const schema2 = await cacheManager.get('schema:catalog');
      const pattern1 = await cacheManager.get('pattern:search');

      expect(schema1).toBeUndefined();
      expect(schema2).toBeUndefined();
      expect(pattern1).toBe('pattern1'); // Should not be deleted
    });

    it('should invalidate keys matching regex', async () => {
      await cacheManager.set('schema:orders:v1', 'schema1');
      await cacheManager.set('schema:orders:v2', 'schema2');
      await cacheManager.set('schema:catalog:v1', 'schema3');

      await cacheManager.invalidatePattern(/schema:orders:/);

      const schema1 = await cacheManager.get('schema:orders:v1');
      const schema2 = await cacheManager.get('schema:orders:v2');
      const schema3 = await cacheManager.get('schema:catalog:v1');

      expect(schema1).toBeUndefined();
      expect(schema2).toBeUndefined();
      expect(schema3).toBe('schema3'); // Should not be deleted
    });

    it('should clear all cache', async () => {
      await cacheManager.set('key1', 'value1');
      await cacheManager.set('key2', 'value2');
      await cacheManager.set('key3', 'value3');

      await cacheManager.clear();

      const value1 = await cacheManager.get('key1');
      const value2 = await cacheManager.get('key2');
      const value3 = await cacheManager.get('key3');

      expect(value1).toBeUndefined();
      expect(value2).toBeUndefined();
      expect(value3).toBeUndefined();
    });
  });

  describe('cache statistics', () => {
    it('should return cache size and keys', async () => {
      await cacheManager.set('key1', 'value1');
      await cacheManager.set('key2', 'value2');
      await cacheManager.set('key3', 'value3');

      const stats = await cacheManager.getStats();

      expect(stats.size).toBe(3);
      expect(stats.keys).toContain('key1');
      expect(stats.keys).toContain('key2');
      expect(stats.keys).toContain('key3');
    });

    it('should return empty stats for empty cache', async () => {
      const stats = await cacheManager.getStats();

      expect(stats.size).toBe(0);
      expect(stats.keys).toEqual([]);
    });
  });

  describe('getOrSet (cache-aside pattern)', () => {
    it('should return cached value if exists', async () => {
      await cacheManager.set('cached-key', 'cached-value');

      const factoryCalled = jest.fn().mockResolvedValue('new-value');
      const value = await cacheManager.getOrSet('cached-key', factoryCalled);

      expect(value).toBe('cached-value');
      expect(factoryCalled).not.toHaveBeenCalled();
    });

    it('should call factory and cache result if not exists', async () => {
      const factory = jest.fn().mockResolvedValue('new-value');
      const value = await cacheManager.getOrSet('new-key', factory);

      expect(value).toBe('new-value');
      expect(factory).toHaveBeenCalledTimes(1);

      // Should be cached now
      const cached = await cacheManager.get('new-key');
      expect(cached).toBe('new-value');
    });

    it('should use specified cache type TTL', async () => {
      const factory = jest.fn().mockResolvedValue('schema-data');
      await cacheManager.getOrSet('schema-key', factory, CacheType.SCHEMA);

      // Verify it was cached
      const cached = await cacheManager.get('schema-key');
      expect(cached).toBe('schema-data');
    });
  });

  describe('wrap (function memoization)', () => {
    it('should cache function results', async () => {
      const expensiveFn = jest.fn().mockResolvedValue('result');
      const wrapped = cacheManager.wrap('fn', CacheType.DEFAULT, expensiveFn);

      const result1 = await wrapped('arg1', 'arg2');
      const result2 = await wrapped('arg1', 'arg2');

      expect(result1).toBe('result');
      expect(result2).toBe('result');
      expect(expensiveFn).toHaveBeenCalledTimes(1); // Only called once
    });

    it('should cache different results for different arguments', async () => {
      let callCount = 0;
      const fn = jest.fn().mockImplementation(async (arg: string) => {
        callCount++;
        return `result-${arg}-${callCount}`;
      });

      const wrapped = cacheManager.wrap('fn', CacheType.DEFAULT, fn);

      const result1 = await wrapped('a');
      const result2 = await wrapped('b');
      const result3 = await wrapped('a'); // Should use cache

      expect(result1).toBe('result-a-1');
      expect(result2).toBe('result-b-2');
      expect(result3).toBe('result-a-1'); // Cached from first call
      expect(fn).toHaveBeenCalledTimes(2); // Not called for result3
    });
  });

  describe('cache key builders', () => {
    it('should build schema key without type', () => {
      const key = CacheManager.buildSchemaKey('orders');
      expect(key).toBe('schema:orders');
    });

    it('should build schema key with type', () => {
      const key = CacheManager.buildSchemaKey('orders', 'Order');
      expect(key).toBe('schema:orders:Order');
    });

    it('should build discovery key', () => {
      const key = CacheManager.buildDiscoveryKey('orders', 'members');
      expect(key).toBe('discovery:orders:members');
    });

    it('should build pattern key from query', () => {
      const query = { service: 'orders', apiType: 'rest' };
      const key = CacheManager.buildPatternKey(query);
      expect(key).toBe('pattern:{"service":"orders","apiType":"rest"}');
    });

    it('should build consistent pattern keys for same query', () => {
      const query1 = { service: 'orders', tags: ['member'] };
      const query2 = { service: 'orders', tags: ['member'] };

      const key1 = CacheManager.buildPatternKey(query1);
      const key2 = CacheManager.buildPatternKey(query2);

      expect(key1).toBe(key2);
    });
  });

  describe('real-world scenarios', () => {
    it('should cache GraphQL schema', async () => {
      const schema = {
        types: [
          { name: 'Order', fields: ['id', 'total'] },
          { name: 'Member', fields: ['id', 'name'] },
        ],
      };

      const key = CacheManager.buildSchemaKey('orders');
      await cacheManager.set(key, schema, CacheType.SCHEMA);

      const cached = await cacheManager.get(key);
      expect(cached).toEqual(schema);
    });

    it('should cache REST discovery results', async () => {
      const discoveryResult = {
        patterns: [
          { endpoint: '/api/members', method: 'GET', status: 200 },
          { endpoint: '/api/members/{id}', method: 'GET', status: 200 },
        ],
      };

      const key = CacheManager.buildDiscoveryKey('api', 'members');
      await cacheManager.set(key, discoveryResult, CacheType.DISCOVERY);

      const cached = await cacheManager.get(key);
      expect(cached).toEqual(discoveryResult);
    });

    it('should cache pattern search results', async () => {
      const searchResults = [
        { id: '1', name: 'Get Orders', score: 95 },
        { id: '2', name: 'Get Member Orders', score: 87 },
      ];

      const query = { service: 'orders', tags: ['members'] };
      const key = CacheManager.buildPatternKey(query);
      await cacheManager.set(key, searchResults, CacheType.PATTERN);

      const cached = await cacheManager.get(key);
      expect(cached).toEqual(searchResults);
    });

    it('should invalidate all schemas for a service', async () => {
      await cacheManager.set('schema:orders', { full: true });
      await cacheManager.set('schema:orders:Order', { type: 'Order' });
      await cacheManager.set('schema:orders:Member', { type: 'Member' });
      await cacheManager.set('schema:catalog', { full: true });

      // Invalidate all orders schemas
      await cacheManager.invalidatePattern(/^schema:orders/);

      expect(await cacheManager.get('schema:orders')).toBeUndefined();
      expect(await cacheManager.get('schema:orders:Order')).toBeUndefined();
      expect(await cacheManager.get('schema:orders:Member')).toBeUndefined();
      expect(await cacheManager.get('schema:catalog')).toEqual({ full: true });
    });
  });

  describe('edge cases', () => {
    it('should handle undefined values', async () => {
      await cacheManager.set('undefined-key', undefined);
      const value = await cacheManager.get('undefined-key');
      // cache-manager treats undefined as "not set"
      expect(value).toBeUndefined();
    });

    it('should handle null values', async () => {
      await cacheManager.set('null-key', null);
      const value = await cacheManager.get('null-key');
      expect(value).toBeNull();
    });

    it('should handle empty string', async () => {
      await cacheManager.set('empty-string', '');
      const value = await cacheManager.get('empty-string');
      expect(value).toBe('');
    });

    it('should handle zero', async () => {
      await cacheManager.set('zero', 0);
      const value = await cacheManager.get('zero');
      expect(value).toBe(0);
    });

    it('should handle false', async () => {
      await cacheManager.set('false', false);
      const value = await cacheManager.get('false');
      expect(value).toBe(false);
    });
  });
});
