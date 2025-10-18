import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import { APIClientManager } from '../../../src/engine/client-manager';
import type { ServiceRegistry } from '../../../src/types/config';

// Mock RESTClient
jest.mock('../../../src/engine/rest-client');

describe('APIClientManager', () => {
  let manager: APIClientManager;
  let testRegistry: ServiceRegistry;

  beforeEach(() => {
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
            token: 'test-token',
          },
          timeout: 5000,
          retries: 3,
        },
        catalog: {
          name: 'Catalog Service',
          type: 'graphql',
          enabled: true,
          endpoint: 'https://api.catalog.example.com/graphql',
          auth: {
            type: 'apiKey',
            apiKey: 'test-key',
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

    manager = new APIClientManager(testRegistry);
  });

  describe('getClient', () => {
    it('should create and return a client for REST service', () => {
      const client = manager.getClient('orders');
      expect(client).toBeDefined();
    });

    it('should return cached client on subsequent calls', () => {
      const client1 = manager.getClient('orders');
      const client2 = manager.getClient('orders');
      expect(client1).toBe(client2);
    });

    it('should throw error for non-existent service', () => {
      expect(() => manager.getClient('nonexistent')).toThrow('Service not found');
    });

    it('should throw error for disabled service', () => {
      expect(() => manager.getClient('disabled')).toThrow('Service is disabled');
    });

    it('should throw error for non-REST service', () => {
      expect(() => manager.getClient('catalog')).toThrow('Service is not a REST service');
    });
  });

  describe('hasService', () => {
    it('should return true for enabled REST service', () => {
      expect(manager.hasService('orders')).toBe(true);
    });

    it('should return false for disabled service', () => {
      expect(manager.hasService('disabled')).toBe(false);
    });

    it('should return false for GraphQL service', () => {
      expect(manager.hasService('catalog')).toBe(false);
    });

    it('should return false for non-existent service', () => {
      expect(manager.hasService('nonexistent')).toBe(false);
    });
  });

  describe('getAvailableServices', () => {
    it('should return only enabled REST services', () => {
      const services = manager.getAvailableServices();
      expect(services).toEqual(['orders']);
      expect(services).not.toContain('disabled');
      expect(services).not.toContain('catalog');
    });
  });

  describe('getServiceConfig', () => {
    it('should return service configuration', () => {
      const config = manager.getServiceConfig('orders');
      expect(config).toBeDefined();
      expect(config!.name).toBe('Orders Service');
      expect(config!.baseUrl).toBe('https://api.orders.example.com');
    });

    it('should return undefined for non-existent service', () => {
      const config = manager.getServiceConfig('nonexistent');
      expect(config).toBeUndefined();
    });
  });

  describe('closeClient', () => {
    it('should remove client from cache', () => {
      const client1 = manager.getClient('orders');
      manager.closeClient('orders');
      const client2 = manager.getClient('orders');
      expect(client1).not.toBe(client2);
    });
  });

  describe('closeAll', () => {
    it('should clear all cached clients', () => {
      manager.getClient('orders');
      const stats1 = manager.getStats();
      expect(stats1.activeRESTClients).toBe(1);

      manager.closeAll();
      const stats2 = manager.getStats();
      expect(stats2.activeRESTClients).toBe(0);
    });
  });

  describe('getStats', () => {
    it('should return correct statistics', () => {
      const stats = manager.getStats();

      expect(stats.totalServices).toBe(3);
      expect(stats.enabledServices).toBe(2);
      expect(stats.restServices).toBe(1);
      expect(stats.activeRESTClients).toBe(0);
      expect(stats.graphqlServices).toBe(1); // catalog service is GraphQL
      expect(stats.activeGraphQLClients).toBe(0);
    });

    it('should track active clients', () => {
      manager.getClient('orders');
      const stats = manager.getStats();

      expect(stats.activeRESTClients).toBe(1);
    });
  });

  describe('executeRequest', () => {
    it('should execute request through client', async () => {
      // Get client to set up mock
      const client = manager.getClient('orders');
      const mockRequest = jest.fn<any>().mockResolvedValue({
        success: true,
        status: 200,
        data: { message: 'test' },
        metadata: {
          duration: 100,
          attempts: 1,
          timestamp: new Date().toISOString(),
        },
      });
      (client as any).request = mockRequest;

      const response = await manager.executeRequest('orders', {
        method: 'GET',
        path: '/test',
      });

      expect(response.success).toBe(true);
      expect(mockRequest).toHaveBeenCalledWith({
        method: 'GET',
        path: '/test',
      });
    });
  });
});
