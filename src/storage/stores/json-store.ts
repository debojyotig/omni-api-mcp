/**
 * JSON file-based pattern storage
 * Simple, portable storage using JSON files
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import type { PatternStore } from '../pattern-store.js';
import type { APIPattern, PatternQuery, PatternUsage } from '../../types/pattern.js';

/**
 * JSON file storage structure
 */
interface JSONStorage {
  version: string;
  patterns: Record<string, APIPattern>;
  usageHistory: PatternUsage[];
}

/**
 * JSON file-based pattern store
 */
export class JSONPatternStore implements PatternStore {
  private filePath: string;
  private storage: JSONStorage;
  private initialized: boolean = false;

  constructor(filePath: string) {
    this.filePath = filePath;
    this.storage = {
      version: '1.0.0',
      patterns: {},
      usageHistory: [],
    };
  }

  /**
   * Initialize storage (load from file or create new)
   */
  async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    try {
      // Try to load existing file
      const data = await fs.readFile(this.filePath, 'utf-8');
      this.storage = JSON.parse(data);
    } catch (error: any) {
      // File doesn't exist or is invalid - create new
      if (error.code === 'ENOENT') {
        // Ensure directory exists
        const dir = path.dirname(this.filePath);
        await fs.mkdir(dir, { recursive: true });

        // Create empty storage file
        await this.persist();
      } else {
        throw new Error(`Failed to initialize JSON storage: ${error.message}`);
      }
    }

    this.initialized = true;
  }

  /**
   * Persist storage to file
   */
  private async persist(): Promise<void> {
    // Ensure directory exists (in case it was deleted)
    const dir = path.dirname(this.filePath);
    await fs.mkdir(dir, { recursive: true });

    const data = JSON.stringify(this.storage, null, 2);
    await fs.writeFile(this.filePath, data, 'utf-8');
  }

  /**
   * Save pattern to storage
   */
  async savePattern(pattern: APIPattern): Promise<void> {
    this.ensureInitialized();

    // Update or create pattern
    this.storage.patterns[pattern.id] = pattern;

    await this.persist();
  }

  /**
   * Get pattern by ID
   */
  async getPattern(id: string): Promise<APIPattern | null> {
    this.ensureInitialized();

    return this.storage.patterns[id] || null;
  }

  /**
   * Search patterns by query
   */
  async searchPatterns(query: PatternQuery): Promise<APIPattern[]> {
    this.ensureInitialized();

    let results = Object.values(this.storage.patterns);

    // Filter by service
    if (query.service) {
      results = results.filter(p => p.service === query.service);
    }

    // Filter by API type
    if (query.apiType) {
      results = results.filter(p => p.apiType === query.apiType);
    }

    // Filter by name (partial match, case-insensitive)
    if (query.name) {
      const searchName = query.name.toLowerCase();
      results = results.filter(p =>
        p.name.toLowerCase().includes(searchName)
      );
    }

    // Filter by tags (must have at least one matching tag)
    if (query.tags && query.tags.length > 0) {
      results = results.filter(p =>
        query.tags!.some(tag => p.tags.includes(tag))
      );
    }

    // Sort by last used (most recent first)
    results.sort((a, b) => {
      const aTime = new Date(a.metadata.lastUsed).getTime();
      const bTime = new Date(b.metadata.lastUsed).getTime();
      return bTime - aTime;
    });

    // Apply limit
    if (query.limit && query.limit > 0) {
      results = results.slice(0, query.limit);
    }

    return results;
  }

  /**
   * Get all patterns for a service
   */
  async getPatternsByService(service: string): Promise<APIPattern[]> {
    return this.searchPatterns({ service });
  }

  /**
   * Delete a pattern
   */
  async deletePattern(id: string): Promise<boolean> {
    this.ensureInitialized();

    if (this.storage.patterns[id]) {
      delete this.storage.patterns[id];
      await this.persist();
      return true;
    }

    return false;
  }

  /**
   * Record pattern usage
   */
  async recordUsage(usage: PatternUsage): Promise<void> {
    this.ensureInitialized();

    // Add to usage history
    this.storage.usageHistory.push(usage);

    // Keep only last 1000 usage records
    if (this.storage.usageHistory.length > 1000) {
      this.storage.usageHistory = this.storage.usageHistory.slice(-1000);
    }

    // Update pattern metadata
    await this.updateMetadata(usage.patternId, usage.success, usage.responseTime);
  }

  /**
   * Update pattern metadata
   */
  async updateMetadata(
    patternId: string,
    success: boolean,
    responseTime: number
  ): Promise<void> {
    this.ensureInitialized();

    const pattern = this.storage.patterns[patternId];
    if (!pattern) {
      return;
    }

    // Update counts
    if (success) {
      pattern.metadata.successCount++;
    } else {
      pattern.metadata.failureCount++;
    }

    // Update last used
    pattern.metadata.lastUsed = new Date().toISOString();

    // Update average response time (running average)
    const totalCount = pattern.metadata.successCount + pattern.metadata.failureCount;
    const currentAvg = pattern.metadata.avgResponseTime;
    pattern.metadata.avgResponseTime =
      ((currentAvg * (totalCount - 1)) + responseTime) / totalCount;

    await this.persist();
  }

  /**
   * Get all patterns
   */
  async getAllPatterns(): Promise<APIPattern[]> {
    this.ensureInitialized();

    return Object.values(this.storage.patterns);
  }

  /**
   * Clear all patterns
   */
  async clear(): Promise<void> {
    this.ensureInitialized();

    this.storage.patterns = {};
    this.storage.usageHistory = [];

    await this.persist();
  }

  /**
   * Close storage (nothing to do for JSON)
   */
  async close(): Promise<void> {
    // No-op for JSON storage
  }

  /**
   * Get usage history (debugging/analytics)
   */
  async getUsageHistory(limit?: number): Promise<PatternUsage[]> {
    this.ensureInitialized();

    let history = [...this.storage.usageHistory];

    // Most recent first
    history.reverse();

    if (limit && limit > 0) {
      history = history.slice(0, limit);
    }

    return history;
  }

  /**
   * Ensure storage is initialized
   */
  private ensureInitialized(): void {
    if (!this.initialized) {
      throw new Error('JSONPatternStore not initialized. Call initialize() first.');
    }
  }
}
