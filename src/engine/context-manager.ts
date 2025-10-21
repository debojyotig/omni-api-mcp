/**
 * Context Manager
 *
 * Manages context across tool calls to reduce redundant API requests
 * and maintain session state.
 */

import { createCache, type Cache } from 'cache-manager';
import { generateTraceId } from './logger.js';
import {
  type SessionContext,
  type ContextEntry,
  type ContextMetadata,
  type ContextEntryType,
  type ContextManagerConfig,
  type ContextQueryOptions,
  type ContextHint,
} from '../types/context.js';

/**
 * Default configuration
 */
const DEFAULT_CONFIG: Required<ContextManagerConfig> = {
  ttl: 5 * 60 * 1000, // 5 minutes
  maxEntriesPerSession: 100,
  maxSessions: 1000,
  enablePersistence: false,
};

/**
 * Context Manager for maintaining state across tool calls
 */
export class ContextManager {
  private cache: Cache;
  private config: Required<ContextManagerConfig>;
  private activeSessions: Map<string, SessionContext>;

  constructor(config?: ContextManagerConfig) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.activeSessions = new Map();
    this.cache = createCache({
      ttl: this.config.ttl,
    });
  }

  /**
   * Create a new session or get existing session
   */
  async getOrCreateSession(sessionId?: string): Promise<SessionContext> {
    // If no sessionId provided, create a new one
    if (!sessionId) {
      return this.createSession();
    }

    // Try to get from active sessions
    let session = this.activeSessions.get(sessionId);
    if (session) {
      // Update last active time
      session.lastActiveAt = new Date().toISOString();
      return session;
    }

    // Try to restore from cache
    const cachedSession = await this.cache.get<SessionContext>(`session:${sessionId}`);
    if (cachedSession) {
      // Restore to active sessions
      this.activeSessions.set(sessionId, cachedSession);
      cachedSession.lastActiveAt = new Date().toISOString();
      return cachedSession;
    }

    // Session doesn't exist, create new one with specified ID
    return this.createSession(sessionId);
  }

  /**
   * Create a new session
   */
  private createSession(sessionId?: string): SessionContext {
    const id = sessionId || generateTraceId();
    const now = new Date().toISOString();

    const session: SessionContext = {
      sessionId: id,
      startedAt: now,
      lastActiveAt: now,
      entries: new Map(),
      metadata: {},
    };

    this.activeSessions.set(id, session);
    return session;
  }

  /**
   * Store a context entry in a session
   */
  async storeContext<T>(
    sessionId: string,
    type: ContextEntryType | string,
    data: T,
    options?: {
      entryId?: string;
      traceId?: string;
      tool?: string;
      relatedEntries?: string[];
      tags?: string[];
      ttl?: number;
    }
  ): Promise<ContextEntry<T>> {
    // Get or create session
    const session = await this.getOrCreateSession(sessionId);

    // Check entry limit
    if (session.entries.size >= this.config.maxEntriesPerSession) {
      // Remove oldest entry
      const oldestEntry = this.findOldestEntry(session);
      if (oldestEntry) {
        session.entries.delete(oldestEntry.id);
      }
    }

    // Create context entry
    const entry: ContextEntry<T> = {
      id: options?.entryId || generateTraceId(),
      type,
      data,
      metadata: {
        createdAt: new Date().toISOString(),
        lastAccessedAt: new Date().toISOString(),
        accessCount: 0,
        traceId: options?.traceId,
        tool: options?.tool,
      },
      relatedEntries: options?.relatedEntries,
      tags: options?.tags,
    };

    // Store in session
    session.entries.set(entry.id, entry);

    // Persist to cache
    await this.persistSession(session, options?.ttl);

    return entry;
  }

  /**
   * Retrieve a context entry
   */
  async getContext<T = any>(sessionId: string, entryId: string): Promise<ContextEntry<T> | null> {
    const session = await this.getOrCreateSession(sessionId);
    const entry = session.entries.get(entryId) as ContextEntry<T> | undefined;

    if (entry) {
      // Update access metadata
      entry.metadata.lastAccessedAt = new Date().toISOString();
      entry.metadata.accessCount++;
      await this.persistSession(session);
    }

    return entry || null;
  }

  /**
   * Query context entries in a session
   */
  async queryContext(sessionId: string, options?: ContextQueryOptions): Promise<ContextEntry[]> {
    const session = await this.getOrCreateSession(sessionId);
    let entries = Array.from(session.entries.values());

    // Filter by type
    if (options?.type) {
      entries = entries.filter((e) => e.type === options.type);
    }

    // Filter by tags
    if (options?.tags && options.tags.length > 0) {
      entries = entries.filter((e) => {
        if (!e.tags) return false;
        return options.tags!.some((tag) => e.tags!.includes(tag));
      });
    }

    // Filter by tool
    if (options?.tool) {
      entries = entries.filter((e) => e.metadata.tool === options.tool);
    }

    // Sort
    if (options?.sortBy) {
      const sortBy = options.sortBy;
      const order = options.sortOrder || 'desc';
      entries.sort((a, b) => {
        let aVal: string | number = '';
        let bVal: string | number = '';

        if (sortBy === 'createdAt') {
          aVal = a.metadata.createdAt;
          bVal = b.metadata.createdAt;
        } else if (sortBy === 'lastAccessedAt') {
          aVal = a.metadata.lastAccessedAt;
          bVal = b.metadata.lastAccessedAt;
        } else if (sortBy === 'accessCount') {
          aVal = a.metadata.accessCount;
          bVal = b.metadata.accessCount;
        }

        if (order === 'asc') {
          return aVal > bVal ? 1 : -1;
        } else {
          return aVal < bVal ? 1 : -1;
        }
      });
    }

    // Limit
    if (options?.limit) {
      entries = entries.slice(0, options.limit);
    }

    return entries;
  }

  /**
   * Get all context entries for a session
   */
  async getAllContext(sessionId: string): Promise<ContextEntry[]> {
    const session = await this.getOrCreateSession(sessionId);
    return Array.from(session.entries.values());
  }

  /**
   * Create a context hint for tool output
   */
  createContextHint(sessionId: string, resultId: string, relatedEntries?: string[]): ContextHint {
    return {
      sessionId,
      resultId,
      relatedEntries,
    };
  }

  /**
   * Get session statistics
   */
  async getSessionStats(sessionId: string): Promise<{
    sessionId: string;
    entryCount: number;
    startedAt: string;
    lastActiveAt: string;
    duration: number;
    entriesByType: Record<string, number>;
  } | null> {
    const session = this.activeSessions.get(sessionId);
    if (!session) {
      return null;
    }

    // Count entries by type
    const entriesByType: Record<string, number> = {};
    for (const entry of session.entries.values()) {
      entriesByType[entry.type] = (entriesByType[entry.type] || 0) + 1;
    }

    // Calculate duration
    const started = new Date(session.startedAt).getTime();
    const lastActive = new Date(session.lastActiveAt).getTime();
    const duration = lastActive - started;

    return {
      sessionId: session.sessionId,
      entryCount: session.entries.size,
      startedAt: session.startedAt,
      lastActiveAt: session.lastActiveAt,
      duration,
      entriesByType,
    };
  }

  /**
   * Clear a specific session
   */
  async clearSession(sessionId: string): Promise<void> {
    this.activeSessions.delete(sessionId);
    await this.cache.del(`session:${sessionId}`);
  }

  /**
   * Clear all sessions
   */
  async clearAllSessions(): Promise<void> {
    this.activeSessions.clear();
    await this.cache.clear();
  }

  /**
   * Get number of active sessions
   */
  getActiveSessionCount(): number {
    return this.activeSessions.size;
  }

  /**
   * Persist session to cache
   */
  private async persistSession(session: SessionContext, ttl?: number): Promise<void> {
    const effectiveTtl = ttl || this.config.ttl;
    await this.cache.set(`session:${session.sessionId}`, session, effectiveTtl);
  }

  /**
   * Find oldest entry in session (for eviction)
   */
  private findOldestEntry(session: SessionContext): ContextEntry | null {
    if (session.entries.size === 0) return null;

    let oldest: ContextEntry | null = null;
    let oldestTime = Infinity;

    for (const entry of session.entries.values()) {
      const time = new Date(entry.metadata.createdAt).getTime();
      if (time < oldestTime) {
        oldestTime = time;
        oldest = entry;
      }
    }

    return oldest;
  }

  /**
   * Clean up expired sessions periodically
   */
  async cleanupExpiredSessions(): Promise<number> {
    const now = Date.now();
    let cleaned = 0;

    for (const [sessionId, session] of this.activeSessions.entries()) {
      const lastActive = new Date(session.lastActiveAt).getTime();
      const age = now - lastActive;

      if (age > this.config.ttl) {
        await this.clearSession(sessionId);
        cleaned++;
      }
    }

    return cleaned;
  }
}
