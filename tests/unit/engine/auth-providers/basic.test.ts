/**
 * Unit tests for BasicAuthProvider
 */

import { BasicAuthProvider } from '../../../../src/engine/auth-providers/basic';
import type { BasicAuth } from '../../../../src/types/config';

describe('BasicAuthProvider', () => {
  let provider: BasicAuthProvider;

  beforeEach(() => {
    provider = new BasicAuthProvider();
    // Clear environment variables
    delete process.env.TEST_USERNAME;
    delete process.env.TEST_PASSWORD;
  });

  describe('getHeaders', () => {
    it('should return headers with base64 encoded credentials', () => {
      const config: BasicAuth = {
        type: 'basic',
        username: 'testuser',
        password: 'testpass',
      };

      const headers = provider.getHeaders(config);

      // testuser:testpass in base64 is dGVzdHVzZXI6dGVzdHBhc3M=
      expect(headers).toEqual({
        Authorization: 'Basic dGVzdHVzZXI6dGVzdHBhc3M=',
      });
    });

    it('should resolve username and password from environment variables', () => {
      process.env.TEST_USERNAME = 'envuser';
      process.env.TEST_PASSWORD = 'envpass';

      const config: BasicAuth = {
        type: 'basic',
        usernameEnvVar: 'TEST_USERNAME',
        passwordEnvVar: 'TEST_PASSWORD',
      };

      const headers = provider.getHeaders(config);

      // envuser:envpass in base64 is ZW52dXNlcjplbnZwYXNz
      expect(headers).toEqual({
        Authorization: 'Basic ZW52dXNlcjplbnZwYXNz',
      });
    });

    it('should prefer direct credentials over environment variables', () => {
      process.env.TEST_USERNAME = 'envuser';
      process.env.TEST_PASSWORD = 'envpass';

      const config: BasicAuth = {
        type: 'basic',
        username: 'directuser',
        password: 'directpass',
        usernameEnvVar: 'TEST_USERNAME',
        passwordEnvVar: 'TEST_PASSWORD',
      };

      const headers = provider.getHeaders(config);

      // directuser:directpass in base64 is ZGlyZWN0dXNlcjpkaXJlY3RwYXNz
      expect(headers).toEqual({
        Authorization: 'Basic ZGlyZWN0dXNlcjpkaXJlY3RwYXNz',
      });
    });

    it('should throw error if username not found', () => {
      const config: BasicAuth = {
        type: 'basic',
        usernameEnvVar: 'NON_EXISTENT_USER',
        password: 'testpass',
      };

      expect(() => provider.getHeaders(config)).toThrow(
        'Username and password not found in config or environment variables'
      );
    });

    it('should throw error if password not found', () => {
      const config: BasicAuth = {
        type: 'basic',
        username: 'testuser',
        passwordEnvVar: 'NON_EXISTENT_PASS',
      };

      expect(() => provider.getHeaders(config)).toThrow(
        'Username and password not found in config or environment variables'
      );
    });

    it('should throw error for wrong auth type', () => {
      const config: any = {
        type: 'bearer',
        token: 'some-token',
      };

      expect(() => provider.getHeaders(config)).toThrow(
        'BasicAuthProvider requires auth type "basic"'
      );
    });

    it('should handle special characters in credentials', () => {
      const config: BasicAuth = {
        type: 'basic',
        username: 'user@example.com',
        password: 'p@ss:w0rd!',
      };

      const headers = provider.getHeaders(config);

      // Verify it's a valid base64 string
      expect(headers.Authorization).toMatch(/^Basic [A-Za-z0-9+/]+=*$/);

      // Decode and verify
      const encoded = headers.Authorization.replace('Basic ', '');
      const decoded = Buffer.from(encoded, 'base64').toString('utf-8');
      expect(decoded).toBe('user@example.com:p@ss:w0rd!');
    });
  });

  describe('validate', () => {
    it('should validate config with direct credentials', () => {
      const config: BasicAuth = {
        type: 'basic',
        username: 'user',
        password: 'pass',
      };

      expect(provider.validate(config)).toBe(true);
    });

    it('should validate config with environment variables', () => {
      process.env.TEST_USERNAME = 'user';
      process.env.TEST_PASSWORD = 'pass';

      const config: BasicAuth = {
        type: 'basic',
        usernameEnvVar: 'TEST_USERNAME',
        passwordEnvVar: 'TEST_PASSWORD',
      };

      expect(provider.validate(config)).toBe(true);
    });

    it('should validate mixed config (direct username, env password)', () => {
      process.env.TEST_PASSWORD = 'pass';

      const config: BasicAuth = {
        type: 'basic',
        username: 'user',
        passwordEnvVar: 'TEST_PASSWORD',
      };

      expect(provider.validate(config)).toBe(true);
    });

    it('should reject wrong auth type', () => {
      const config: any = {
        type: 'apiKey',
        apiKey: 'test',
      };

      expect(provider.validate(config)).toBe(false);
    });

    it('should reject config without username', () => {
      const config: BasicAuth = {
        type: 'basic',
        password: 'pass',
      };

      expect(provider.validate(config)).toBe(false);
    });

    it('should reject config without password', () => {
      const config: BasicAuth = {
        type: 'basic',
        username: 'user',
      };

      expect(provider.validate(config)).toBe(false);
    });

    it('should reject config with missing username env var', () => {
      process.env.TEST_PASSWORD = 'pass';

      const config: BasicAuth = {
        type: 'basic',
        usernameEnvVar: 'NON_EXISTENT_USER',
        passwordEnvVar: 'TEST_PASSWORD',
      };

      expect(provider.validate(config)).toBe(false);
    });

    it('should reject config with missing password env var', () => {
      process.env.TEST_USERNAME = 'user';

      const config: BasicAuth = {
        type: 'basic',
        usernameEnvVar: 'TEST_USERNAME',
        passwordEnvVar: 'NON_EXISTENT_PASS',
      };

      expect(provider.validate(config)).toBe(false);
    });
  });
});
