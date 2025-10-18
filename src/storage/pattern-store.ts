/**
 * PatternStore interface
 * Abstract interface for pattern storage backends
 */

import type { APIPattern, PatternQuery, PatternUsage } from '../types/pattern.js';

/**
 * Pattern storage interface
 * Implementations: JSON file, SQLite
 */
export interface PatternStore {
  /**
   * Initialize the storage backend
   */
  initialize(): Promise<void>;

  /**
   * Save a new pattern or update existing
   */
  savePattern(pattern: APIPattern): Promise<void>;

  /**
   * Get a pattern by ID
   */
  getPattern(id: string): Promise<APIPattern | null>;

  /**
   * Search patterns by query
   */
  searchPatterns(query: PatternQuery): Promise<APIPattern[]>;

  /**
   * Get all patterns for a service
   */
  getPatternsByService(service: string): Promise<APIPattern[]>;

  /**
   * Delete a pattern by ID
   */
  deletePattern(id: string): Promise<boolean>;

  /**
   * Record pattern usage
   */
  recordUsage(usage: PatternUsage): Promise<void>;

  /**
   * Update pattern metadata (success/failure counts, avg response time)
   */
  updateMetadata(patternId: string, success: boolean, responseTime: number): Promise<void>;

  /**
   * Get all patterns (for export/debugging)
   */
  getAllPatterns(): Promise<APIPattern[]>;

  /**
   * Clear all patterns
   */
  clear(): Promise<void>;

  /**
   * Close the storage backend
   */
  close(): Promise<void>;
}

/**
 * Storage configuration
 */
export interface StorageConfig {
  type: 'json' | 'sqlite';
  path: string; // File path for JSON or SQLite database
}
