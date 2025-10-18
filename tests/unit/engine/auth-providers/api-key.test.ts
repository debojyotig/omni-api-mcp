/**
 * Unit tests for ApiKeyAuthProvider
 */

import { ApiKeyAuthProvider } from '../../../../src/engine/auth-providers/api-key';
import type { ApiKeyAuth } from '../../../../src/types/config';

describe('ApiKeyAuthProvider', () => {
  let provider: ApiKeyAuthProvider;

  beforeEach(() => {
    provider = new ApiKeyAuthProvider();
    // Clear environment variables
    delete process.env.TEST_API_KEY;
  });

  describe('getHeaders', () => {
    it('should return headers with API key from config', () => {
      const config: ApiKeyAuth = {
        type: 'apiKey',
        apiKey: 'test-api-key-123',
      };

      const headers = provider.getHeaders(config);

      expect(headers).toEqual({
        'X-API-Key': 'test-api-key-123',
      });
    });

    it('should use custom header name if specified', () => {
      const config: ApiKeyAuth = {
        type: 'apiKey',
        apiKey: 'test-key',
        apiKeyHeader: 'X-Custom-API-Key',
      };

      const headers = provider.getHeaders(config);

      expect(headers).toEqual({
        'X-Custom-API-Key': 'test-key',
      });
    });

    it('should resolve API key from environment variable', () => {
      process.env.TEST_API_KEY = 'env-api-key-456';

      const config: ApiKeyAuth = {
        type: 'apiKey',
        apiKeyEnvVar: 'TEST_API_KEY',
      };

      const headers = provider.getHeaders(config);

      expect(headers).toEqual({
        'X-API-Key': 'env-api-key-456',
      });
    });

    it('should prefer direct API key over environment variable', () => {
      process.env.TEST_API_KEY = 'env-key';

      const config: ApiKeyAuth = {
        type: 'apiKey',
        apiKey: 'direct-key',
        apiKeyEnvVar: 'TEST_API_KEY',
      };

      const headers = provider.getHeaders(config);

      expect(headers).toEqual({
        'X-API-Key': 'direct-key',
      });
    });

    it('should throw error if API key not found', () => {
      const config: ApiKeyAuth = {
        type: 'apiKey',
        apiKeyEnvVar: 'NON_EXISTENT_VAR',
      };

      expect(() => provider.getHeaders(config)).toThrow(
        'API key not found in config or environment variable'
      );
    });

    it('should throw error for wrong auth type', () => {
      const config: any = {
        type: 'bearer',
        token: 'some-token',
      };

      expect(() => provider.getHeaders(config)).toThrow(
        'ApiKeyAuthProvider requires auth type "apiKey"'
      );
    });
  });

  describe('validate', () => {
    it('should validate config with direct API key', () => {
      const config: ApiKeyAuth = {
        type: 'apiKey',
        apiKey: 'test-key',
      };

      expect(provider.validate(config)).toBe(true);
    });

    it('should validate config with environment variable', () => {
      process.env.TEST_API_KEY = 'test-value';

      const config: ApiKeyAuth = {
        type: 'apiKey',
        apiKeyEnvVar: 'TEST_API_KEY',
      };

      expect(provider.validate(config)).toBe(true);
    });

    it('should reject wrong auth type', () => {
      const config: any = {
        type: 'bearer',
        token: 'test',
      };

      expect(provider.validate(config)).toBe(false);
    });

    it('should reject config without API key or env var', () => {
      const config: ApiKeyAuth = {
        type: 'apiKey',
      };

      expect(provider.validate(config)).toBe(false);
    });

    it('should reject config with missing environment variable', () => {
      const config: ApiKeyAuth = {
        type: 'apiKey',
        apiKeyEnvVar: 'NON_EXISTENT_VAR',
      };

      expect(provider.validate(config)).toBe(false);
    });
  });
});
