/**
 * SQLite-based pattern storage
 * Relational database storage for patterns with better query performance
 */

import Database from 'better-sqlite3';
import * as fs from 'fs';
import * as path from 'path';
import type { PatternStore } from '../pattern-store.js';
import type { APIPattern, PatternQuery, PatternUsage } from '../../types/pattern.js';

/**
 * SQLite pattern store
 */
export class SQLitePatternStore implements PatternStore {
  private db: Database.Database | null = null;
  private dbPath: string;
  private initialized: boolean = false;

  constructor(dbPath: string) {
    this.dbPath = dbPath;
  }

  /**
   * Initialize database (create tables if needed)
   */
  async initialize(): Promise<void> {
    if (this.initialized) {
      return;
    }

    try {
      // Ensure directory exists
      const dir = path.dirname(this.dbPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      // Open database
      this.db = new Database(this.dbPath);

      // Create tables
      this.createTables();

      this.initialized = true;
    } catch (error: any) {
      throw new Error(`Failed to initialize SQLite storage: ${error.message}`);
    }
  }

  /**
   * Create database tables
   */
  private createTables(): void {
    if (!this.db) {
      throw new Error('Database not initialized');
    }

    // Patterns table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS patterns (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        service TEXT NOT NULL,
        api_type TEXT NOT NULL CHECK(api_type IN ('rest', 'graphql')),
        pattern_data TEXT NOT NULL,
        tags TEXT NOT NULL,
        created_at TEXT NOT NULL,
        last_used TEXT NOT NULL,
        success_count INTEGER NOT NULL DEFAULT 0,
        failure_count INTEGER NOT NULL DEFAULT 0,
        avg_response_time REAL NOT NULL DEFAULT 0,
        embedding BLOB
      )
    `);

    // Usage history table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS usage_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pattern_id TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        success INTEGER NOT NULL,
        response_time REAL NOT NULL,
        error TEXT,
        FOREIGN KEY (pattern_id) REFERENCES patterns(id) ON DELETE CASCADE
      )
    `);

    // Indexes for better query performance
    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_patterns_service ON patterns(service);
      CREATE INDEX IF NOT EXISTS idx_patterns_api_type ON patterns(api_type);
      CREATE INDEX IF NOT EXISTS idx_patterns_last_used ON patterns(last_used DESC);
      CREATE INDEX IF NOT EXISTS idx_usage_pattern_id ON usage_history(pattern_id);
      CREATE INDEX IF NOT EXISTS idx_usage_timestamp ON usage_history(timestamp DESC);
    `);
  }

  /**
   * Save pattern to database
   */
  async savePattern(pattern: APIPattern & { embedding?: Float32Array }): Promise<void> {
    this.ensureInitialized();

    // Serialize embedding if present
    const embeddingBuffer = pattern.embedding
      ? Buffer.from(pattern.embedding.buffer)
      : null;

    const stmt = this.db!.prepare(`
      INSERT OR REPLACE INTO patterns (
        id, name, description, service, api_type, pattern_data, tags,
        created_at, last_used, success_count, failure_count, avg_response_time, embedding
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      pattern.id,
      pattern.name,
      pattern.description,
      pattern.service,
      pattern.apiType,
      JSON.stringify(pattern.pattern),
      JSON.stringify(pattern.tags),
      pattern.metadata.createdAt,
      pattern.metadata.lastUsed,
      pattern.metadata.successCount,
      pattern.metadata.failureCount,
      pattern.metadata.avgResponseTime,
      embeddingBuffer
    );
  }

  /**
   * Update embedding for a pattern
   */
  async updateEmbedding(id: string, embedding: Float32Array): Promise<void> {
    this.ensureInitialized();

    const embeddingBuffer = Buffer.from(embedding.buffer);
    const stmt = this.db!.prepare('UPDATE patterns SET embedding = ? WHERE id = ?');
    stmt.run(embeddingBuffer, id);
  }

  /**
   * Get pattern by ID
   */
  async getPattern(id: string): Promise<APIPattern | null> {
    this.ensureInitialized();

    const stmt = this.db!.prepare('SELECT * FROM patterns WHERE id = ?');
    const row = stmt.get(id) as any;

    if (!row) {
      return null;
    }

    return this.rowToPattern(row);
  }

  /**
   * Search patterns by query
   */
  async searchPatterns(query: PatternQuery): Promise<APIPattern[]> {
    this.ensureInitialized();

    let sql = 'SELECT * FROM patterns WHERE 1=1';
    const params: any[] = [];

    // Build WHERE clause
    if (query.service) {
      sql += ' AND service = ?';
      params.push(query.service);
    }

    if (query.apiType) {
      sql += ' AND api_type = ?';
      params.push(query.apiType);
    }

    if (query.name) {
      sql += ' AND name LIKE ?';
      params.push(`%${query.name}%`);
    }

    // Tag filtering (patterns must have at least one matching tag)
    if (query.tags && query.tags.length > 0) {
      // This is a simplified approach - check if ANY tag matches
      // For exact tag matching, we'd need a separate tags table
      const tagConditions = query.tags.map(() => 'tags LIKE ?').join(' OR ');
      sql += ` AND (${tagConditions})`;
      query.tags.forEach(tag => {
        params.push(`%"${tag}"%`);
      });
    }

    // Order by last used (most recent first)
    sql += ' ORDER BY last_used DESC';

    // Apply limit
    if (query.limit && query.limit > 0) {
      sql += ' LIMIT ?';
      params.push(query.limit);
    }

    const stmt = this.db!.prepare(sql);
    const rows = stmt.all(...params) as any[];

    return rows.map(row => this.rowToPattern(row));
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

    const stmt = this.db!.prepare('DELETE FROM patterns WHERE id = ?');
    const result = stmt.run(id);

    return result.changes > 0;
  }

  /**
   * Record pattern usage
   */
  async recordUsage(usage: PatternUsage): Promise<void> {
    this.ensureInitialized();

    // Insert usage record
    const stmt = this.db!.prepare(`
      INSERT INTO usage_history (pattern_id, timestamp, success, response_time, error)
      VALUES (?, ?, ?, ?, ?)
    `);

    stmt.run(
      usage.patternId,
      usage.timestamp,
      usage.success ? 1 : 0,
      usage.responseTime,
      usage.error || null
    );

    // Clean up old usage records (keep last 1000)
    this.db!.prepare(`
      DELETE FROM usage_history
      WHERE id NOT IN (
        SELECT id FROM usage_history
        ORDER BY timestamp DESC
        LIMIT 1000
      )
    `).run();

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

    // Get current pattern
    const pattern = await this.getPattern(patternId);
    if (!pattern) {
      return;
    }

    // Calculate new values
    const newSuccessCount = success
      ? pattern.metadata.successCount + 1
      : pattern.metadata.successCount;
    const newFailureCount = success
      ? pattern.metadata.failureCount
      : pattern.metadata.failureCount + 1;

    const totalCount = newSuccessCount + newFailureCount;
    const currentAvg = pattern.metadata.avgResponseTime;
    const newAvgResponseTime =
      ((currentAvg * (totalCount - 1)) + responseTime) / totalCount;

    // Update pattern
    const stmt = this.db!.prepare(`
      UPDATE patterns
      SET last_used = ?,
          success_count = ?,
          failure_count = ?,
          avg_response_time = ?
      WHERE id = ?
    `);

    stmt.run(
      new Date().toISOString(),
      newSuccessCount,
      newFailureCount,
      newAvgResponseTime,
      patternId
    );
  }

  /**
   * Get all patterns
   */
  async getAllPatterns(): Promise<APIPattern[]> {
    this.ensureInitialized();

    const stmt = this.db!.prepare('SELECT * FROM patterns ORDER BY last_used DESC');
    const rows = stmt.all() as any[];

    return rows.map(row => this.rowToPattern(row));
  }

  /**
   * Clear all patterns
   */
  async clear(): Promise<void> {
    this.ensureInitialized();

    this.db!.prepare('DELETE FROM usage_history').run();
    this.db!.prepare('DELETE FROM patterns').run();
  }

  /**
   * Close database connection
   */
  async close(): Promise<void> {
    if (this.db) {
      this.db.close();
      this.db = null;
      this.initialized = false;
    }
  }

  /**
   * Get usage history (debugging/analytics)
   */
  async getUsageHistory(limit?: number): Promise<PatternUsage[]> {
    this.ensureInitialized();

    let sql = 'SELECT * FROM usage_history ORDER BY timestamp DESC';

    if (limit && limit > 0) {
      sql += ` LIMIT ${limit}`;
    }

    const stmt = this.db!.prepare(sql);
    const rows = stmt.all() as any[];

    return rows.map(row => ({
      patternId: row.pattern_id,
      timestamp: row.timestamp,
      success: row.success === 1,
      responseTime: row.response_time,
      error: row.error || undefined,
    }));
  }

  /**
   * Convert database row to APIPattern
   */
  private rowToPattern(row: any): APIPattern & { embedding?: Float32Array } {
    const pattern: APIPattern & { embedding?: Float32Array } = {
      id: row.id,
      name: row.name,
      description: row.description,
      service: row.service,
      apiType: row.api_type,
      pattern: JSON.parse(row.pattern_data),
      tags: JSON.parse(row.tags),
      metadata: {
        createdAt: row.created_at,
        lastUsed: row.last_used,
        successCount: row.success_count,
        failureCount: row.failure_count,
        avgResponseTime: row.avg_response_time,
      },
    };

    // Deserialize embedding if present
    if (row.embedding) {
      const buffer = row.embedding as Buffer;
      pattern.embedding = new Float32Array(
        buffer.buffer,
        buffer.byteOffset,
        buffer.length / 4
      );
    }

    return pattern;
  }

  /**
   * Ensure storage is initialized
   */
  private ensureInitialized(): void {
    if (!this.initialized || !this.db) {
      throw new Error('SQLitePatternStore not initialized. Call initialize() first.');
    }
  }
}
