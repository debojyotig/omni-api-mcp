import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { AuthManager } from '../../../src/engine/auth-manager';
import { BearerAuthProvider } from '../../../src/engine/auth-providers/bearer';
import type { ServiceRegistry } from '../../../src/types/config';
import type { AuthProvider } from '../../../src/types/auth';

describe('AuthManager', () => {
  let manager: AuthManager;
  let testRegistry: ServiceRegistry;
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    process.env.TEST_TOKEN = 'test-token-123';

    testRegistry = {
      version: '1.0',
      services: {
        orders: {
          name: 'Orders Service',
          type: 'rest',
          enabled: true,
          baseUrl: 'https://api.orders.example.com',
          auth: {
            type: 'bearer',
            tokenEnvVar: 'TEST_TOKEN',
          },
          timeout: 5000,
          retries: 3,
        },
        disabled: {
          name: 'Disabled Service',
          type: 'rest',
          enabled: false,
          baseUrl: 'https://api.disabled.example.com',
          auth: {
            type: 'bearer',
            token: 'disabled-token',
          },
          timeout: 5000,
          retries: 3,
        },
      },
    };

    manager = new AuthManager(testRegistry);
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  describe('constructor', () => {
    it('should register bearer auth provider by default', () => {
      expect(manager.hasProvider('bearer')).toBe(true);
    });

    it('should return list of registered providers', () => {
      const types = manager.getRegisteredProviderTypes();
      expect(types).toContain('bearer');
    });
  });

  describe('registerProvider', () => {
    it('should allow registering custom auth providers', () => {
      const customProvider: AuthProvider = {
        getHeaders: () => ({ 'X-Custom-Auth': 'custom-value' }),
      };

      manager.registerProvider('custom', customProvider);

      expect(manager.hasProvider('custom')).toBe(true);
      expect(manager.getRegisteredProviderTypes()).toContain('custom');
    });
  });

  describe('getAuthHeaders', () => {
    it('should return auth headers for a service', async () => {
      const headers = await manager.getAuthHeaders('orders');

      expect(headers).toEqual({
        Authorization: 'Bearer test-token-123',
      });
    });

    it('should throw error for non-existent service', async () => {
      await expect(manager.getAuthHeaders('nonexistent')).rejects.toThrow(
        'Service not found'
      );
    });

    it('should throw error for disabled service', async () => {
      await expect(manager.getAuthHeaders('disabled')).rejects.toThrow(
        'Service is disabled'
      );
    });

    it('should throw error if provider is not registered', async () => {
      testRegistry.services.custom = {
        name: 'Custom Service',
        type: 'rest',
        enabled: true,
        baseUrl: 'https://api.custom.example.com',
        auth: {
          type: 'custom',
          customProvider: 'custom-provider',
        },
        timeout: 5000,
        retries: 3,
      };

      await expect(manager.getAuthHeaders('custom')).rejects.toThrow(
        'No auth provider registered for type: custom'
      );
    });
  });

  describe('getAuthHeadersForConfig', () => {
    it('should return headers for bearer auth config', async () => {
      const headers = await manager.getAuthHeadersForConfig({
        type: 'bearer',
        token: 'direct-token',
      });

      expect(headers).toEqual({
        Authorization: 'Bearer direct-token',
      });
    });

    it('should validate config before getting headers', async () => {
      await expect(
        manager.getAuthHeadersForConfig({
          type: 'bearer',
          // No token or tokenEnvVar
        })
      ).rejects.toThrow('Invalid auth configuration');
    });

    it('should throw error for unregistered auth type', async () => {
      await expect(
        manager.getAuthHeadersForConfig({
          type: 'custom',
          customProvider: 'unregistered-provider',
        } as any)
      ).rejects.toThrow('No auth provider registered for type: unregistered-provider');
    });
  });

  describe('validateServiceAuth', () => {
    it('should validate service with valid auth config', () => {
      const isValid = manager.validateServiceAuth('orders');
      expect(isValid).toBe(true);
    });

    it('should return false for non-existent service', () => {
      const isValid = manager.validateServiceAuth('nonexistent');
      expect(isValid).toBe(false);
    });

    it('should return false for service with unregistered auth type', () => {
      testRegistry.services.custom = {
        name: 'Custom Service',
        type: 'rest',
        enabled: true,
        baseUrl: 'https://api.custom.example.com',
        auth: {
          type: 'custom',
          customProvider: 'custom-provider',
        },
        timeout: 5000,
        retries: 3,
      };

      const isValid = manager.validateServiceAuth('custom');
      expect(isValid).toBe(false);
    });

    it('should validate with provider that has no validate method', () => {
      const simpleProvider: AuthProvider = {
        getHeaders: () => ({ 'X-Simple': 'value' }),
      };

      // Register as 'apiKey' type to match the auth config
      manager.registerProvider('apiKey', simpleProvider);

      testRegistry.services.simple = {
        name: 'Simple Service',
        type: 'rest',
        enabled: true,
        baseUrl: 'https://api.simple.example.com',
        auth: {
          type: 'apiKey',
          apiKey: 'test-key',
        },
        timeout: 5000,
        retries: 3,
      };

      // Should return true when no validate method exists
      const isValid = manager.validateServiceAuth('simple');
      expect(isValid).toBe(true);
    });
  });

  describe('hasProvider', () => {
    it('should return true for registered provider', () => {
      expect(manager.hasProvider('bearer')).toBe(true);
      expect(manager.hasProvider('apiKey')).toBe(true);
      expect(manager.hasProvider('basic')).toBe(true);
      expect(manager.hasProvider('oauth2')).toBe(true);
    });

    it('should return false for unregistered provider', () => {
      expect(manager.hasProvider('unregistered')).toBe(false);
    });
  });

  describe('getRegisteredProviderTypes', () => {
    it('should return all registered provider types', () => {
      const customProvider: AuthProvider = {
        getHeaders: () => ({ 'X-Custom': 'value' }),
      };

      manager.registerProvider('custom', customProvider);

      const types = manager.getRegisteredProviderTypes();

      expect(types).toContain('bearer');
      expect(types).toContain('apiKey');
      expect(types).toContain('basic');
      expect(types).toContain('oauth2');
      expect(types).toContain('none');
      expect(types).toContain('custom');
      expect(types.length).toBe(6);
    });
  });
});
