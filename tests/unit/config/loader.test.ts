import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import path from 'path';
import {
  loadServiceRegistry,
  validateConfigFile,
  getServiceConfig,
  getEnabledServices,
  getServicesByTag,
  getServicesByType,
  resolveAuthCredentials,
} from '../../../src/config/loader';

describe('Config Loader', () => {
  const testConfigPath = path.join(__dirname, '../../fixtures/test-config.json');
  const originalEnv = process.env;

  beforeEach(() => {
    // Reset environment before each test
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    // Restore environment after each test
    process.env = originalEnv;
  });

  describe('loadServiceRegistry', () => {
    it('should load a valid configuration file', async () => {
      const result = await loadServiceRegistry({
        configPath: testConfigPath,
        validateEnvVars: false,
      });

      expect(result.registry.version).toBe('1.0');
      expect(result.registry.services['test-service']).toBeDefined();
      expect(result.metadata.serviceCount).toBe(2);
      expect(result.metadata.enabledServiceCount).toBe(1);
    });

    it('should throw error for non-existent file', async () => {
      await expect(
        loadServiceRegistry({ configPath: 'non-existent.json', validateEnvVars: false })
      ).rejects.toThrow('Configuration file not found');
    });

    it('should pass validation when tokens are hardcoded', async () => {
      // The test config uses hardcoded tokens, not env vars, so it should pass
      const result = await loadServiceRegistry({
        configPath: testConfigPath,
        validateEnvVars: true,
      });

      expect(result.registry.services['test-service']).toBeDefined();
      expect(result.metadata.serviceCount).toBe(2);
    });
  });

  describe('validateConfigFile', () => {
    it('should validate a correct config file', async () => {
      const result = await validateConfigFile(testConfigPath, false);
      expect(result.valid).toBe(true);
    });

    it('should return error for non-existent file', async () => {
      const result = await validateConfigFile('non-existent.json', false);
      expect(result.valid).toBe(false);
      expect(result.errors![0].path).toBe('file');
    });
  });

  describe('getServiceConfig', () => {
    it('should retrieve a service by ID', async () => {
      const { registry } = await loadServiceRegistry({
        configPath: testConfigPath,
        validateEnvVars: false,
      });

      const service = getServiceConfig(registry, 'test-service');
      expect(service).toBeDefined();
      expect(service!.name).toBe('Test Service');
    });

    it('should return undefined for non-existent service', async () => {
      const { registry } = await loadServiceRegistry({
        configPath: testConfigPath,
        validateEnvVars: false,
      });

      const service = getServiceConfig(registry, 'non-existent');
      expect(service).toBeUndefined();
    });
  });

  describe('getEnabledServices', () => {
    it('should return only enabled services', async () => {
      const { registry } = await loadServiceRegistry({
        configPath: testConfigPath,
        validateEnvVars: false,
      });

      const enabled = getEnabledServices(registry);
      expect(enabled).toHaveLength(1);
      expect(enabled[0].id).toBe('test-service');
      expect(enabled[0].config.enabled).toBe(true);
    });
  });

  describe('getServicesByTag', () => {
    it('should filter services by tag', async () => {
      const { registry } = await loadServiceRegistry({
        configPath: testConfigPath,
        validateEnvVars: false,
      });

      const services = getServicesByTag(registry, 'test');
      expect(services).toHaveLength(1);
      expect(services[0].id).toBe('test-service');
    });

    it('should return empty array for non-existent tag', async () => {
      const { registry } = await loadServiceRegistry({
        configPath: testConfigPath,
        validateEnvVars: false,
      });

      const services = getServicesByTag(registry, 'non-existent');
      expect(services).toHaveLength(0);
    });
  });

  describe('getServicesByType', () => {
    it('should filter services by type', async () => {
      const { registry } = await loadServiceRegistry({
        configPath: testConfigPath,
        validateEnvVars: false,
      });

      const restServices = getServicesByType(registry, 'rest');
      expect(restServices).toHaveLength(2);

      const graphqlServices = getServicesByType(registry, 'graphql');
      expect(graphqlServices).toHaveLength(0);
    });
  });

  describe('resolveAuthCredentials', () => {
    it('should resolve bearer token from direct value', () => {
      const auth = {
        type: 'bearer' as const,
        token: 'direct-token',
      };

      const credentials = resolveAuthCredentials(auth);
      expect(credentials.token).toBe('direct-token');
    });

    it('should resolve bearer token from environment variable', () => {
      process.env.TEST_TOKEN = 'env-token';

      const auth = {
        type: 'bearer' as const,
        tokenEnvVar: 'TEST_TOKEN',
      };

      const credentials = resolveAuthCredentials(auth);
      expect(credentials.token).toBe('env-token');
    });

    it('should resolve API key credentials', () => {
      process.env.TEST_API_KEY = 'test-key';

      const auth = {
        type: 'apiKey' as const,
        apiKeyEnvVar: 'TEST_API_KEY',
        apiKeyHeader: 'X-Custom-Key',
      };

      const credentials = resolveAuthCredentials(auth);
      expect(credentials.apiKey).toBe('test-key');
      expect(credentials.header).toBe('X-Custom-Key');
    });

    it('should resolve basic auth credentials', () => {
      process.env.TEST_USER = 'testuser';
      process.env.TEST_PASS = 'testpass';

      const auth = {
        type: 'basic' as const,
        usernameEnvVar: 'TEST_USER',
        passwordEnvVar: 'TEST_PASS',
      };

      const credentials = resolveAuthCredentials(auth);
      expect(credentials.username).toBe('testuser');
      expect(credentials.password).toBe('testpass');
    });

    it('should resolve OAuth2 credentials', () => {
      process.env.CLIENT_ID = 'test-client-id';
      process.env.CLIENT_SECRET = 'test-client-secret';

      const auth = {
        type: 'oauth2' as const,
        tokenUrl: 'https://auth.example.com/token',
        clientIdEnvVar: 'CLIENT_ID',
        clientSecretEnvVar: 'CLIENT_SECRET',
        scope: 'read:data',
      };

      const credentials = resolveAuthCredentials(auth);
      expect(credentials.tokenUrl).toBe('https://auth.example.com/token');
      expect(credentials.clientId).toBe('test-client-id');
      expect(credentials.clientSecret).toBe('test-client-secret');
      expect(credentials.scope).toBe('read:data');
    });
  });
});
