import {
  generateTraceId,
  LogLevel,
  LogModule,
} from '../../../src/engine/logger';

describe('Logger', () => {
  describe('generateTraceId()', () => {
    it('should generate a valid UUID v4', () => {
      const traceId = generateTraceId();
      // UUID v4 format: xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      expect(traceId).toMatch(uuidRegex);
    });

    it('should generate unique trace IDs', () => {
      const traceId1 = generateTraceId();
      const traceId2 = generateTraceId();
      expect(traceId1).not.toBe(traceId2);
    });

    it('should generate trace IDs with correct format', () => {
      const traceId = generateTraceId();
      const parts = traceId.split('-');
      expect(parts).toHaveLength(5);
      expect(parts[0]).toHaveLength(8);
      expect(parts[1]).toHaveLength(4);
      expect(parts[2]).toHaveLength(4);
      expect(parts[3]).toHaveLength(4);
      expect(parts[4]).toHaveLength(12);
    });
  });

  describe('LogLevel enum', () => {
    it('should export LogLevel enum', () => {
      expect(LogLevel.TRACE).toBe('trace');
      expect(LogLevel.DEBUG).toBe('debug');
      expect(LogLevel.INFO).toBe('info');
      expect(LogLevel.WARN).toBe('warn');
      expect(LogLevel.ERROR).toBe('error');
      expect(LogLevel.FATAL).toBe('fatal');
    });
  });

  describe('LogModule enum', () => {
    it('should export LogModule enum', () => {
      expect(LogModule.TOOLS).toBe('tools');
      expect(LogModule.API_CLIENT).toBe('api-client');
      expect(LogModule.LEARNING).toBe('pattern-learning');
      expect(LogModule.CACHE).toBe('cache');
      expect(LogModule.AUTH).toBe('auth');
      expect(LogModule.HEALTH).toBe('health');
      expect(LogModule.SERVER).toBe('server');
    });
  });
});
