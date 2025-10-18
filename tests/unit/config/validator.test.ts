import { describe, it, expect } from '@jest/globals';
import {
  validateServiceRegistry,
  validateServiceConfig,
  validateEnvironmentVariables,
  isValidServiceRegistry,
  isValidServiceConfig,
} from '../../../src/config/validator';

describe('Config Validator', () => {
  describe('validateServiceRegistry', () => {
    it('should validate a valid service registry', () => {
      const config = {
        version: '1.0',
        services: {
          orders: {
            name: 'Orders Service',
            type: 'rest',
            enabled: true,
            baseUrl: 'https://api.example.com',
            auth: {
              type: 'bearer',
              tokenEnvVar: 'ORDERS_TOKEN',
            },
          },
        },
      };

      const result = validateServiceRegistry(config);
      expect(result.valid).toBe(true);
      expect(result.errors).toBeUndefined();
    });

    it('should reject registry with invalid version format', () => {
      const config = {
        version: '1', // Invalid: should be X.Y
        services: {
          orders: {
            name: 'Orders Service',
            type: 'rest',
            enabled: true,
            baseUrl: 'https://api.example.com',
            auth: { type: 'bearer', tokenEnvVar: 'TOKEN' },
          },
        },
      };

      const result = validateServiceRegistry(config);
      expect(result.valid).toBe(false);
      expect(result.errors).toBeDefined();
      expect(result.errors![0].path).toBe('version');
    });

    it('should reject registry with no services', () => {
      const config = {
        version: '1.0',
        services: {},
      };

      const result = validateServiceRegistry(config);
      expect(result.valid).toBe(false);
      expect(result.errors).toBeDefined();
    });
  });

  describe('validateServiceConfig', () => {
    it('should validate REST service with bearer auth', () => {
      const config = {
        name: 'Orders Service',
        type: 'rest',
        enabled: true,
        baseUrl: 'https://api.example.com',
        auth: {
          type: 'bearer',
          tokenEnvVar: 'ORDERS_TOKEN',
        },
      };

      const result = validateServiceConfig(config);
      expect(result.valid).toBe(true);
    });

    it('should validate GraphQL service with API key auth', () => {
      const config = {
        name: 'Catalog Service',
        type: 'graphql',
        enabled: true,
        endpoint: 'https://api.example.com/graphql',
        auth: {
          type: 'apiKey',
          apiKeyEnvVar: 'CATALOG_KEY',
          apiKeyHeader: 'X-API-Key',
        },
      };

      const result = validateServiceConfig(config);
      expect(result.valid).toBe(true);
    });

    it('should reject REST service without baseUrl', () => {
      const config = {
        name: 'Orders Service',
        type: 'rest',
        enabled: true,
        auth: {
          type: 'bearer',
          tokenEnvVar: 'TOKEN',
        },
      };

      const result = validateServiceConfig(config);
      expect(result.valid).toBe(false);
      expect(result.errors).toBeDefined();
    });

    it('should reject GraphQL service without endpoint', () => {
      const config = {
        name: 'Catalog Service',
        type: 'graphql',
        enabled: true,
        auth: {
          type: 'bearer',
          tokenEnvVar: 'TOKEN',
        },
      };

      const result = validateServiceConfig(config);
      expect(result.valid).toBe(false);
      expect(result.errors).toBeDefined();
    });

    it('should reject bearer auth without token or tokenEnvVar', () => {
      const config = {
        name: 'Service',
        type: 'rest',
        enabled: true,
        baseUrl: 'https://api.example.com',
        auth: {
          type: 'bearer',
        },
      };

      const result = validateServiceConfig(config);
      expect(result.valid).toBe(false);
    });

    it('should validate OAuth2 auth with required fields', () => {
      const config = {
        name: 'Service',
        type: 'rest',
        enabled: true,
        baseUrl: 'https://api.example.com',
        auth: {
          type: 'oauth2',
          tokenUrl: 'https://auth.example.com/token',
          clientIdEnvVar: 'CLIENT_ID',
          clientSecretEnvVar: 'CLIENT_SECRET',
        },
      };

      const result = validateServiceConfig(config);
      expect(result.valid).toBe(true);
    });
  });

  describe('validateEnvironmentVariables', () => {
    it('should pass when environment variables are set', () => {
      process.env.TEST_TOKEN = 'token123';

      const registry = {
        version: '1.0',
        services: {
          test: {
            name: 'Test Service',
            type: 'rest' as const,
            enabled: true,
            baseUrl: 'https://api.example.com',
            auth: {
              type: 'bearer' as const,
              tokenEnvVar: 'TEST_TOKEN',
            },
          },
        },
      };

      const result = validateEnvironmentVariables(registry);
      expect(result.valid).toBe(true);

      delete process.env.TEST_TOKEN;
    });

    it('should fail when environment variables are missing', () => {
      const registry = {
        version: '1.0',
        services: {
          test: {
            name: 'Test Service',
            type: 'rest' as const,
            enabled: true,
            baseUrl: 'https://api.example.com',
            auth: {
              type: 'bearer' as const,
              tokenEnvVar: 'MISSING_TOKEN',
            },
          },
        },
      };

      const result = validateEnvironmentVariables(registry);
      expect(result.valid).toBe(false);
      expect(result.errors).toBeDefined();
      expect(result.errors![0].message).toContain('MISSING_TOKEN');
    });

    it('should warn about disabled services', () => {
      const registry = {
        version: '1.0',
        services: {
          test: {
            name: 'Test Service',
            type: 'rest' as const,
            enabled: false,
            baseUrl: 'https://api.example.com',
            auth: {
              type: 'bearer' as const,
              token: 'hardcoded-token',
            },
          },
        },
      };

      const result = validateEnvironmentVariables(registry);
      expect(result.valid).toBe(true);
      expect(result.warnings).toBeDefined();
      expect(result.warnings![0].message).toContain('disabled');
    });
  });

  describe('Type guards', () => {
    it('isValidServiceRegistry should work correctly', () => {
      const valid = {
        version: '1.0',
        services: {
          test: {
            name: 'Test',
            type: 'rest',
            enabled: true,
            baseUrl: 'https://api.example.com',
            auth: { type: 'bearer', token: 'test' },
          },
        },
      };

      const invalid = { version: '1' };

      expect(isValidServiceRegistry(valid)).toBe(true);
      expect(isValidServiceRegistry(invalid)).toBe(false);
    });

    it('isValidServiceConfig should work correctly', () => {
      const valid = {
        name: 'Test',
        type: 'rest',
        enabled: true,
        baseUrl: 'https://api.example.com',
        auth: { type: 'bearer', token: 'test' },
      };

      const invalid = { name: 'Test' };

      expect(isValidServiceConfig(valid)).toBe(true);
      expect(isValidServiceConfig(invalid)).toBe(false);
    });
  });
});
