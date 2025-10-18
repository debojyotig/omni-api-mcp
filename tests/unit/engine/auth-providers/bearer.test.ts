import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { BearerAuthProvider } from '../../../../src/engine/auth-providers/bearer';
import type { AuthConfig } from '../../../../src/types/config';

describe('BearerAuthProvider', () => {
  let provider: BearerAuthProvider;
  const originalEnv = process.env;

  beforeEach(() => {
    provider = new BearerAuthProvider();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  describe('getHeaders', () => {
    it('should return Authorization header with direct token', () => {
      const config: AuthConfig = {
        type: 'bearer',
        token: 'test-token-123',
      };

      const headers = provider.getHeaders(config);

      expect(headers).toEqual({
        Authorization: 'Bearer test-token-123',
      });
    });

    it('should return Authorization header from environment variable', () => {
      process.env.TEST_TOKEN = 'env-token-456';

      const config: AuthConfig = {
        type: 'bearer',
        tokenEnvVar: 'TEST_TOKEN',
      };

      const headers = provider.getHeaders(config);

      expect(headers).toEqual({
        Authorization: 'Bearer env-token-456',
      });
    });

    it('should prefer direct token over environment variable', () => {
      process.env.TEST_TOKEN = 'env-token';

      const config: AuthConfig = {
        type: 'bearer',
        token: 'direct-token',
        tokenEnvVar: 'TEST_TOKEN',
      };

      const headers = provider.getHeaders(config);

      expect(headers).toEqual({
        Authorization: 'Bearer direct-token',
      });
    });

    it('should throw error if neither token nor tokenEnvVar is provided', () => {
      const config: AuthConfig = {
        type: 'bearer',
      };

      expect(() => provider.getHeaders(config)).toThrow('Bearer token not found');
    });

    it('should throw error if environment variable is not set', () => {
      const config: AuthConfig = {
        type: 'bearer',
        tokenEnvVar: 'NONEXISTENT_VAR',
      };

      expect(() => provider.getHeaders(config)).toThrow('Bearer token not found');
    });

    it('should throw error for non-bearer auth type', () => {
      const config: AuthConfig = {
        type: 'apiKey',
        apiKey: 'test-key',
      };

      expect(() => provider.getHeaders(config)).toThrow(
        'BearerAuthProvider requires auth type "bearer"'
      );
    });
  });

  describe('validate', () => {
    it('should validate config with direct token', () => {
      const config: AuthConfig = {
        type: 'bearer',
        token: 'test-token',
      };

      expect(provider.validate(config)).toBe(true);
    });

    it('should validate config with environment variable that exists', () => {
      process.env.TEST_TOKEN = 'env-token';

      const config: AuthConfig = {
        type: 'bearer',
        tokenEnvVar: 'TEST_TOKEN',
      };

      expect(provider.validate(config)).toBe(true);
    });

    it('should fail validation if environment variable does not exist', () => {
      const config: AuthConfig = {
        type: 'bearer',
        tokenEnvVar: 'NONEXISTENT_VAR',
      };

      expect(provider.validate(config)).toBe(false);
    });

    it('should fail validation if neither token nor tokenEnvVar is provided', () => {
      const config: AuthConfig = {
        type: 'bearer',
      };

      expect(provider.validate(config)).toBe(false);
    });

    it('should fail validation for non-bearer auth type', () => {
      const config: AuthConfig = {
        type: 'apiKey',
        apiKey: 'test-key',
      };

      expect(provider.validate(config)).toBe(false);
    });

    it('should validate config with both token and tokenEnvVar', () => {
      process.env.TEST_TOKEN = 'env-token';

      const config: AuthConfig = {
        type: 'bearer',
        token: 'direct-token',
        tokenEnvVar: 'TEST_TOKEN',
      };

      expect(provider.validate(config)).toBe(true);
    });
  });
});
