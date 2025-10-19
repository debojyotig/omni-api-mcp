/**
 * CacheManager - Centralized caching using cache-manager library
 * Provides TTL-based caching for schemas, patterns, and API responses
 *
 * Uses cache-manager v7 (well-maintained library) instead of custom implementation
 * Benefits: Multiple backends, consistent API, production-ready, Keyv-based
 */

import { createCache, type Cache } from 'cache-manager';

/**
 * Cache type definitions with specific TTL values
 */
export enum CacheType {
  SCHEMA = 'schema',           // GraphQL schemas: 1 hour
  DISCOVERY = 'discovery',     // REST pattern discovery: 30 minutes
  PATTERN = 'pattern',         // Pattern search results: 5 minutes
  DEFAULT = 'default',         // General purpose: 5 minutes
}

/**
 * Cache configuration per type
 */
export interface CacheConfig {
  ttl: number;  // Time to live in milliseconds
  max?: number; // Maximum number of items (optional)
}

/**
 * Default TTL values per cache type (in milliseconds)
 */
const DEFAULT_TTLS: Record<CacheType, number> = {
  [CacheType.SCHEMA]: 3600000,      // 1 hour
  [CacheType.DISCOVERY]: 1800000,   // 30 minutes
  [CacheType.PATTERN]: 300000,      // 5 minutes
  [CacheType.DEFAULT]: 300000,      // 5 minutes
};

/**
 * CacheManager class
 * Wraps cache-manager v7 with type-aware TTL management
 */
export class CacheManager {
  private cache: Cache;
  private ttlConfig: Map<CacheType, number>;
  private keyTracker: Set<string>; // Track keys for pattern matching

  /**
   * Create a new CacheManager
   * @param cache - Cache instance from createCache()
   * @param customTTLs - Custom TTL values per cache type
   */
  private constructor(
    cache: Cache,
    customTTLs?: Partial<Record<CacheType, number>>
  ) {
    this.cache = cache;
    this.ttlConfig = new Map();
    this.keyTracker = new Set();

    // Initialize TTL configuration
    for (const [type, ttl] of Object.entries(DEFAULT_TTLS)) {
      this.ttlConfig.set(type as CacheType, ttl);
    }

    // Apply custom TTLs if provided
    if (customTTLs) {
      for (const [type, ttl] of Object.entries(customTTLs)) {
        if (ttl !== undefined) {
          this.ttlConfig.set(type as CacheType, ttl);
        }
      }
    }
  }

  /**
   * Create a new CacheManager instance
   * @param customTTLs - Custom TTL values per cache type
   * @returns CacheManager instance
   */
  static create(
    customTTLs?: Partial<Record<CacheType, number>>
  ): CacheManager {
    // Create in-memory cache using cache-manager v7 default
    // Default store is in-memory (Keyv-based)
    const cache = createCache({
      ttl: DEFAULT_TTLS[CacheType.DEFAULT], // Default TTL in ms
    });

    return new CacheManager(cache, customTTLs);
  }

  /**
   * Get a value from the cache
   * @param key - Cache key
   * @returns Cached value or undefined if not found/expired
   */
  async get<T>(key: string): Promise<T | undefined> {
    return await this.cache.get<T>(key);
  }

  /**
   * Set a value in the cache with type-aware TTL
   * @param key - Cache key
   * @param value - Value to cache
   * @param type - Cache type (determines TTL)
   * @param customTTL - Custom TTL in milliseconds (overrides type TTL)
   */
  async set<T>(
    key: string,
    value: T,
    type: CacheType = CacheType.DEFAULT,
    customTTL?: number
  ): Promise<void> {
    const ttl = customTTL ?? this.ttlConfig.get(type) ?? DEFAULT_TTLS[CacheType.DEFAULT];
    await this.cache.set(key, value, ttl);
    this.keyTracker.add(key); // Track key
  }

  /**
   * Delete a specific key from the cache
   * @param key - Cache key to delete
   */
  async delete(key: string): Promise<void> {
    await this.cache.del(key);
    this.keyTracker.delete(key); // Remove from tracker
  }

  /**
   * Invalidate (delete) a cache entry
   * Alias for delete() for semantic clarity
   * @param key - Cache key to invalidate
   */
  async invalidate(key: string): Promise<void> {
    await this.delete(key);
  }

  /**
   * Invalidate all cache entries matching a pattern
   * @param pattern - Regex pattern or prefix string
   */
  async invalidatePattern(pattern: string | RegExp): Promise<void> {
    const regex = typeof pattern === 'string' ? new RegExp(`^${pattern}`) : pattern;
    const keysToDelete: string[] = [];

    // Use our key tracker to find matching keys
    for (const key of this.keyTracker) {
      if (regex.test(key)) {
        keysToDelete.push(key);
      }
    }

    // Delete all matching keys
    for (const key of keysToDelete) {
      await this.delete(key);
    }
  }

  /**
   * Clear all cache entries
   */
  async clear(): Promise<void> {
    await this.cache.clear();
    this.keyTracker.clear(); // Clear tracker
  }

  /**
   * Get cache statistics
   * @returns Object with cache stats
   */
  async getStats(): Promise<{
    size: number;
    keys: string[];
  }> {
    // Use our key tracker for stats
    return {
      size: this.keyTracker.size,
      keys: Array.from(this.keyTracker),
    };
  }

  /**
   * Check if a key exists in the cache
   * @param key - Cache key to check
   * @returns True if key exists and not expired
   */
  async has(key: string): Promise<boolean> {
    const value = await this.get(key);
    return value !== undefined;
  }

  /**
   * Get or set a value in the cache (cache-aside pattern)
   * @param key - Cache key
   * @param factory - Function to generate value if not cached
   * @param type - Cache type (determines TTL)
   * @param customTTL - Custom TTL in milliseconds
   * @returns Cached or newly generated value
   */
  async getOrSet<T>(
    key: string,
    factory: () => Promise<T>,
    type: CacheType = CacheType.DEFAULT,
    customTTL?: number
  ): Promise<T> {
    // Try to get from cache first
    const cached = await this.get<T>(key);
    if (cached !== undefined) {
      return cached;
    }

    // Generate new value
    const value = await factory();

    // Cache the value
    await this.set(key, value, type, customTTL);

    return value;
  }

  /**
   * Wrap a function with caching (memoization)
   * @param keyPrefix - Prefix for cache keys
   * @param type - Cache type (determines TTL)
   * @param fn - Function to wrap
   * @returns Wrapped function with caching
   */
  wrap<TArgs extends any[], TReturn>(
    keyPrefix: string,
    type: CacheType,
    fn: (...args: TArgs) => Promise<TReturn>
  ): (...args: TArgs) => Promise<TReturn> {
    return async (...args: TArgs): Promise<TReturn> => {
      // Generate cache key from arguments
      const key = `${keyPrefix}:${JSON.stringify(args)}`;

      return await this.getOrSet(key, () => fn(...args), type);
    };
  }

  /**
   * Get TTL for a specific cache type
   * @param type - Cache type
   * @returns TTL in milliseconds
   */
  getTTL(type: CacheType): number {
    return this.ttlConfig.get(type) ?? DEFAULT_TTLS[CacheType.DEFAULT];
  }

  /**
   * Set TTL for a specific cache type
   * @param type - Cache type
   * @param ttl - TTL in milliseconds
   */
  setTTL(type: CacheType, ttl: number): void {
    this.ttlConfig.set(type, ttl);
  }

  /**
   * Build a cache key for GraphQL schema
   * @param service - Service identifier
   * @param typeName - Optional type name for specific type introspection
   * @returns Cache key
   */
  static buildSchemaKey(service: string, typeName?: string): string {
    return typeName ? `schema:${service}:${typeName}` : `schema:${service}`;
  }

  /**
   * Build a cache key for REST pattern discovery
   * @param service - Service identifier
   * @param resource - Resource name
   * @returns Cache key
   */
  static buildDiscoveryKey(service: string, resource: string): string {
    return `discovery:${service}:${resource}`;
  }

  /**
   * Build a cache key for pattern search results
   * @param query - Search query parameters
   * @returns Cache key
   */
  static buildPatternKey(query: Record<string, any>): string {
    const queryStr = JSON.stringify(query);
    return `pattern:${queryStr}`;
  }
}
