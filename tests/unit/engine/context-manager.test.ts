import { ContextManager } from '../../../src/engine/context-manager';
import { ContextEntryType } from '../../../src/types/context';

describe('ContextManager', () => {
  let contextManager: ContextManager;

  beforeEach(() => {
    contextManager = new ContextManager();
  });

  afterEach(async () => {
    await contextManager.clearAllSessions();
  });

  describe('Session Management', () => {
    it('should create a new session when no sessionId provided', async () => {
      const session = await contextManager.getOrCreateSession();

      expect(session.sessionId).toBeDefined();
      expect(session.startedAt).toBeDefined();
      expect(session.lastActiveAt).toBeDefined();
      expect(session.entries.size).toBe(0);
    });

    it('should create a session with specific sessionId', async () => {
      const sessionId = 'test-session-123';
      const session = await contextManager.getOrCreateSession(sessionId);

      expect(session.sessionId).toBe(sessionId);
      expect(session.entries.size).toBe(0);
    });

    it('should return existing session when called with same sessionId', async () => {
      const sessionId = 'test-session-123';
      const session1 = await contextManager.getOrCreateSession(sessionId);
      const session2 = await contextManager.getOrCreateSession(sessionId);

      expect(session1.sessionId).toBe(session2.sessionId);
      expect(session1.startedAt).toBe(session2.startedAt);
    });

    it('should update lastActiveAt when accessing existing session', async () => {
      const sessionId = 'test-session-123';
      const session1 = await contextManager.getOrCreateSession(sessionId);
      const firstActiveTime = session1.lastActiveAt;

      // Wait a bit
      await new Promise((resolve) => setTimeout(resolve, 10));

      const session2 = await contextManager.getOrCreateSession(sessionId);
      expect(session2.lastActiveAt).not.toBe(firstActiveTime);
    });

    it('should clear a specific session', async () => {
      const sessionId = 'test-session-123';
      await contextManager.getOrCreateSession(sessionId);
      expect(contextManager.getActiveSessionCount()).toBe(1);

      await contextManager.clearSession(sessionId);
      expect(contextManager.getActiveSessionCount()).toBe(0);
    });

    it('should clear all sessions', async () => {
      await contextManager.getOrCreateSession('session-1');
      await contextManager.getOrCreateSession('session-2');
      await contextManager.getOrCreateSession('session-3');
      expect(contextManager.getActiveSessionCount()).toBe(3);

      await contextManager.clearAllSessions();
      expect(contextManager.getActiveSessionCount()).toBe(0);
    });
  });

  describe('Context Storage and Retrieval', () => {
    it('should store context entry in session', async () => {
      const sessionId = 'test-session';
      const data = { result: 'test data' };

      const entry = await contextManager.storeContext(
        sessionId,
        ContextEntryType.API_RESPONSE,
        data,
        { tool: 'test-tool', traceId: 'trace-123' }
      );

      expect(entry.id).toBeDefined();
      expect(entry.type).toBe(ContextEntryType.API_RESPONSE);
      expect(entry.data).toEqual(data);
      expect(entry.metadata.tool).toBe('test-tool');
      expect(entry.metadata.traceId).toBe('trace-123');
      expect(entry.metadata.accessCount).toBe(0);
    });

    it('should retrieve stored context entry', async () => {
      const sessionId = 'test-session';
      const data = { result: 'test data' };

      const stored = await contextManager.storeContext(
        sessionId,
        ContextEntryType.API_RESPONSE,
        data
      );

      const retrieved = await contextManager.getContext(sessionId, stored.id);

      expect(retrieved).toBeDefined();
      expect(retrieved!.id).toBe(stored.id);
      expect(retrieved!.data).toEqual(data);
      expect(retrieved!.metadata.accessCount).toBe(1); // Incremented on retrieval
    });

    it('should return null for non-existent context entry', async () => {
      const sessionId = 'test-session';
      const retrieved = await contextManager.getContext(sessionId, 'non-existent-id');

      expect(retrieved).toBeNull();
    });

    it('should increment access count on each retrieval', async () => {
      const sessionId = 'test-session';
      const data = { result: 'test data' };

      const stored = await contextManager.storeContext(
        sessionId,
        ContextEntryType.API_RESPONSE,
        data
      );

      await contextManager.getContext(sessionId, stored.id);
      await contextManager.getContext(sessionId, stored.id);
      const retrieved = await contextManager.getContext(sessionId, stored.id);

      expect(retrieved!.metadata.accessCount).toBe(3);
    });

    it('should update lastAccessedAt on retrieval', async () => {
      const sessionId = 'test-session';
      const data = { result: 'test data' };

      const stored = await contextManager.storeContext(
        sessionId,
        ContextEntryType.API_RESPONSE,
        data
      );
      const originalAccessTime = stored.metadata.lastAccessedAt;

      await new Promise((resolve) => setTimeout(resolve, 10));

      const retrieved = await contextManager.getContext(sessionId, stored.id);
      expect(retrieved!.metadata.lastAccessedAt).not.toBe(originalAccessTime);
    });

    it('should store related entries and tags', async () => {
      const sessionId = 'test-session';

      const entry = await contextManager.storeContext(
        sessionId,
        ContextEntryType.API_RESPONSE,
        { data: 'test' },
        {
          relatedEntries: ['entry-1', 'entry-2'],
          tags: ['bitcoin', 'cryptocurrency'],
        }
      );

      expect(entry.relatedEntries).toEqual(['entry-1', 'entry-2']);
      expect(entry.tags).toEqual(['bitcoin', 'cryptocurrency']);
    });
  });

  describe('Context Querying', () => {
    beforeEach(async () => {
      const sessionId = 'test-session';

      // Store various context entries
      await contextManager.storeContext(
        sessionId,
        ContextEntryType.API_RESPONSE,
        { api: 'data1' },
        { tool: 'call_rest_api', tags: ['bitcoin'] }
      );

      await contextManager.storeContext(
        sessionId,
        ContextEntryType.API_RESPONSE,
        { api: 'data2' },
        { tool: 'call_graphql', tags: ['ethereum'] }
      );

      await contextManager.storeContext(
        sessionId,
        ContextEntryType.GRAPHQL_SCHEMA,
        { schema: 'test' },
        { tool: 'introspect_graphql_schema', tags: ['schema'] }
      );

      await contextManager.storeContext(
        sessionId,
        ContextEntryType.REST_ENDPOINTS,
        { endpoints: [] },
        { tool: 'explore_rest_patterns', tags: ['discovery'] }
      );
    });

    it('should query all context entries', async () => {
      const entries = await contextManager.getAllContext('test-session');
      expect(entries).toHaveLength(4);
    });

    it('should filter by type', async () => {
      const entries = await contextManager.queryContext('test-session', {
        type: ContextEntryType.API_RESPONSE,
      });

      expect(entries).toHaveLength(2);
      entries.forEach((entry) => {
        expect(entry.type).toBe(ContextEntryType.API_RESPONSE);
      });
    });

    it('should filter by tool', async () => {
      const entries = await contextManager.queryContext('test-session', {
        tool: 'call_rest_api',
      });

      expect(entries).toHaveLength(1);
      expect(entries[0].metadata.tool).toBe('call_rest_api');
    });

    it('should filter by tags', async () => {
      const entries = await contextManager.queryContext('test-session', {
        tags: ['bitcoin'],
      });

      expect(entries).toHaveLength(1);
      expect(entries[0].tags).toContain('bitcoin');
    });

    it('should filter by multiple tags (OR logic)', async () => {
      const entries = await contextManager.queryContext('test-session', {
        tags: ['bitcoin', 'ethereum'],
      });

      expect(entries).toHaveLength(2);
    });

    it('should limit results', async () => {
      const entries = await contextManager.queryContext('test-session', {
        limit: 2,
      });

      expect(entries).toHaveLength(2);
    });

    it('should sort by createdAt ascending', async () => {
      const entries = await contextManager.queryContext('test-session', {
        sortBy: 'createdAt',
        sortOrder: 'asc',
      });

      expect(entries).toHaveLength(4);
      // Verify chronological order
      for (let i = 1; i < entries.length; i++) {
        const prev = new Date(entries[i - 1].metadata.createdAt).getTime();
        const curr = new Date(entries[i].metadata.createdAt).getTime();
        expect(curr).toBeGreaterThanOrEqual(prev);
      }
    });

    it('should sort by createdAt descending', async () => {
      const entries = await contextManager.queryContext('test-session', {
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      expect(entries).toHaveLength(4);
      // Verify reverse chronological order
      for (let i = 1; i < entries.length; i++) {
        const prev = new Date(entries[i - 1].metadata.createdAt).getTime();
        const curr = new Date(entries[i].metadata.createdAt).getTime();
        expect(curr).toBeLessThanOrEqual(prev);
      }
    });

    it('should combine multiple filters', async () => {
      const entries = await contextManager.queryContext('test-session', {
        type: ContextEntryType.API_RESPONSE,
        tool: 'call_rest_api',
        tags: ['bitcoin'],
        limit: 1,
      });

      expect(entries).toHaveLength(1);
      expect(entries[0].type).toBe(ContextEntryType.API_RESPONSE);
      expect(entries[0].metadata.tool).toBe('call_rest_api');
      expect(entries[0].tags).toContain('bitcoin');
    });
  });

  describe('Entry Eviction', () => {
    it('should evict oldest entry when max entries exceeded', async () => {
      const manager = new ContextManager({ maxEntriesPerSession: 3 });
      const sessionId = 'test-session';

      // Store 3 entries
      const entry1 = await manager.storeContext(sessionId, ContextEntryType.API_RESPONSE, {
        data: '1',
      });
      await new Promise((resolve) => setTimeout(resolve, 10));

      const entry2 = await manager.storeContext(sessionId, ContextEntryType.API_RESPONSE, {
        data: '2',
      });
      await new Promise((resolve) => setTimeout(resolve, 10));

      const entry3 = await manager.storeContext(sessionId, ContextEntryType.API_RESPONSE, {
        data: '3',
      });

      // Verify 3 entries
      let entries = await manager.getAllContext(sessionId);
      expect(entries).toHaveLength(3);

      await new Promise((resolve) => setTimeout(resolve, 10));

      // Store 4th entry (should evict oldest)
      await manager.storeContext(sessionId, ContextEntryType.API_RESPONSE, { data: '4' });

      // Verify still 3 entries
      entries = await manager.getAllContext(sessionId);
      expect(entries).toHaveLength(3);

      // Verify oldest entry was evicted
      const retrieved1 = await manager.getContext(sessionId, entry1.id);
      expect(retrieved1).toBeNull();

      // Verify others still exist
      const retrieved2 = await manager.getContext(sessionId, entry2.id);
      const retrieved3 = await manager.getContext(sessionId, entry3.id);
      expect(retrieved2).not.toBeNull();
      expect(retrieved3).not.toBeNull();

      await manager.clearAllSessions();
    });
  });

  describe('Context Hints', () => {
    it('should create context hint', () => {
      const hint = contextManager.createContextHint('session-123', 'result-456', [
        'entry-1',
        'entry-2',
      ]);

      expect(hint.sessionId).toBe('session-123');
      expect(hint.resultId).toBe('result-456');
      expect(hint.relatedEntries).toEqual(['entry-1', 'entry-2']);
    });

    it('should create context hint without related entries', () => {
      const hint = contextManager.createContextHint('session-123', 'result-456');

      expect(hint.sessionId).toBe('session-123');
      expect(hint.resultId).toBe('result-456');
      expect(hint.relatedEntries).toBeUndefined();
    });
  });

  describe('Session Statistics', () => {
    it('should return session stats', async () => {
      const sessionId = 'test-session';

      // Create session with some entries
      await contextManager.storeContext(sessionId, ContextEntryType.API_RESPONSE, { data: '1' });
      await contextManager.storeContext(sessionId, ContextEntryType.API_RESPONSE, { data: '2' });
      await contextManager.storeContext(sessionId, ContextEntryType.GRAPHQL_SCHEMA, {
        schema: 'test',
      });

      const stats = await contextManager.getSessionStats(sessionId);

      expect(stats).toBeDefined();
      expect(stats!.sessionId).toBe(sessionId);
      expect(stats!.entryCount).toBe(3);
      expect(stats!.startedAt).toBeDefined();
      expect(stats!.lastActiveAt).toBeDefined();
      expect(stats!.duration).toBeGreaterThanOrEqual(0);
      expect(stats!.entriesByType).toEqual({
        api_response: 2,
        graphql_schema: 1,
      });
    });

    it('should return null for non-existent session', async () => {
      const stats = await contextManager.getSessionStats('non-existent');
      expect(stats).toBeNull();
    });
  });

  describe('Session Cleanup', () => {
    it('should cleanup expired sessions', async () => {
      const manager = new ContextManager({ ttl: 100 }); // 100ms TTL

      // Create sessions
      await manager.getOrCreateSession('session-1');
      await manager.getOrCreateSession('session-2');

      expect(manager.getActiveSessionCount()).toBe(2);

      // Wait for TTL to expire
      await new Promise((resolve) => setTimeout(resolve, 150));

      // Cleanup
      const cleaned = await manager.cleanupExpiredSessions();

      expect(cleaned).toBe(2);
      expect(manager.getActiveSessionCount()).toBe(0);

      await manager.clearAllSessions();
    });

    it('should not cleanup active sessions', async () => {
      const manager = new ContextManager({ ttl: 5000 }); // 5 second TTL

      await manager.getOrCreateSession('session-1');
      expect(manager.getActiveSessionCount()).toBe(1);

      const cleaned = await manager.cleanupExpiredSessions();

      expect(cleaned).toBe(0);
      expect(manager.getActiveSessionCount()).toBe(1);

      await manager.clearAllSessions();
    });
  });

  describe('Configuration', () => {
    it('should use default configuration', () => {
      const manager = new ContextManager();
      expect(manager).toBeDefined();
    });

    it('should accept custom TTL', () => {
      const manager = new ContextManager({ ttl: 10 * 60 * 1000 }); // 10 minutes
      expect(manager).toBeDefined();
    });

    it('should accept custom max entries per session', () => {
      const manager = new ContextManager({ maxEntriesPerSession: 50 });
      expect(manager).toBeDefined();
    });

    it('should accept custom max sessions', () => {
      const manager = new ContextManager({ maxSessions: 500 });
      expect(manager).toBeDefined();
    });
  });
});
