import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import { CallRestApiTool, CallRestApiInputSchema } from '../../../src/tools/generic/call-rest-api';
import { APIClientManager } from '../../../src/engine/client-manager';
import type { ServiceRegistry } from '../../../src/types/config';

// Mock client manager
jest.mock('../../../src/engine/client-manager');

describe('CallRestApiTool', () => {
  let tool: CallRestApiTool;
  let mockClientManager: jest.Mocked<APIClientManager>;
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
      },
    };

    mockClientManager = new APIClientManager(testRegistry) as jest.Mocked<APIClientManager>;
    tool = new CallRestApiTool(mockClientManager);
  });

  describe('getDefinition', () => {
    it('should return tool definition', () => {
      const definition = CallRestApiTool.getDefinition();

      expect(definition.name).toBe('call_rest_api');
      expect(definition.description).toContain('REST API call');
      expect(definition.inputSchema.type).toBe('object');
      expect(definition.inputSchema.required).toContain('service');
      expect(definition.inputSchema.required).toContain('method');
      expect(definition.inputSchema.required).toContain('path');
    });
  });

  describe('Input validation', () => {
    it('should validate correct input', () => {
      const input = {
        service: 'orders',
        method: 'GET',
        path: '/api/v1/users',
      };

      const result = CallRestApiInputSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it('should reject missing service', () => {
      const input = {
        method: 'GET',
        path: '/api/v1/users',
      };

      const result = CallRestApiInputSchema.safeParse(input);
      expect(result.success).toBe(false);
    });

    it('should reject invalid HTTP method', () => {
      const input = {
        service: 'orders',
        method: 'INVALID',
        path: '/api/v1/users',
      };

      const result = CallRestApiInputSchema.safeParse(input);
      expect(result.success).toBe(false);
    });

    it('should accept optional path params', () => {
      const input = {
        service: 'orders',
        method: 'GET',
        path: '/api/v1/users/{id}',
        pathParams: { id: '123' },
      };

      const result = CallRestApiInputSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it('should accept optional query params', () => {
      const input = {
        service: 'orders',
        method: 'GET',
        path: '/api/v1/users',
        queryParams: { limit: 10, status: 'active' },
      };

      const result = CallRestApiInputSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it('should accept optional body', () => {
      const input = {
        service: 'orders',
        method: 'POST',
        path: '/api/v1/users',
        body: { name: 'John Doe' },
      };

      const result = CallRestApiInputSchema.safeParse(input);
      expect(result.success).toBe(true);
    });
  });

  describe('execute', () => {
    it('should execute successful GET request', async () => {
      mockClientManager.hasService.mockReturnValue(true);
      mockClientManager.executeRequest.mockResolvedValue({
        success: true,
        status: 200,
        statusText: 'OK',
        headers: { 'content-type': 'application/json' },
        data: { users: [] },
        metadata: {
          duration: 100,
          attempts: 1,
          timestamp: new Date().toISOString(),
        },
      });

      const result = await tool.execute({
        service: 'orders',
        method: 'GET',
        path: '/api/v1/users',
      });

      expect(result.success).toBe(true);
      expect(result.statusCode).toBe(200);
      expect(result.data).toEqual({ users: [] });
      expect(result.requestDetails.method).toBe('GET');
    });

    it('should substitute path parameters', async () => {
      mockClientManager.hasService.mockReturnValue(true);
      mockClientManager.executeRequest.mockResolvedValue({
        success: true,
        status: 200,
        statusText: 'OK',
        headers: {},
        data: { id: '123', name: 'User 123' },
        metadata: {
          duration: 100,
          attempts: 1,
          timestamp: new Date().toISOString(),
        },
      });

      await tool.execute({
        service: 'orders',
        method: 'GET',
        path: '/api/v1/users/{id}',
        pathParams: { id: '123' },
      });

      expect(mockClientManager.executeRequest).toHaveBeenCalledWith(
        'orders',
        expect.objectContaining({
          path: '/api/v1/users/123',
        })
      );
    });

    it('should encode path parameters', async () => {
      mockClientManager.hasService.mockReturnValue(true);
      mockClientManager.executeRequest.mockResolvedValue({
        success: true,
        status: 200,
        statusText: 'OK',
        headers: {},
        data: {},
        metadata: {
          duration: 100,
          attempts: 1,
          timestamp: new Date().toISOString(),
        },
      });

      await tool.execute({
        service: 'orders',
        method: 'GET',
        path: '/api/v1/users/{email}',
        pathParams: { email: 'user@example.com' },
      });

      expect(mockClientManager.executeRequest).toHaveBeenCalledWith(
        'orders',
        expect.objectContaining({
          path: '/api/v1/users/user%40example.com',
        })
      );
    });

    it('should pass query parameters', async () => {
      mockClientManager.hasService.mockReturnValue(true);
      mockClientManager.executeRequest.mockResolvedValue({
        success: true,
        status: 200,
        statusText: 'OK',
        headers: {},
        data: [],
        metadata: {
          duration: 100,
          attempts: 1,
          timestamp: new Date().toISOString(),
        },
      });

      await tool.execute({
        service: 'orders',
        method: 'GET',
        path: '/api/v1/users',
        queryParams: { limit: 10, status: 'active' },
      });

      expect(mockClientManager.executeRequest).toHaveBeenCalledWith(
        'orders',
        expect.objectContaining({
          params: { limit: 10, status: 'active' },
        })
      );
    });

    it('should pass request body for POST', async () => {
      mockClientManager.hasService.mockReturnValue(true);
      mockClientManager.executeRequest.mockResolvedValue({
        success: true,
        status: 201,
        statusText: 'Created',
        headers: {},
        data: { id: '456', name: 'New User' },
        metadata: {
          duration: 150,
          attempts: 1,
          timestamp: new Date().toISOString(),
        },
      });

      const body = { name: 'New User', email: 'new@example.com' };

      await tool.execute({
        service: 'orders',
        method: 'POST',
        path: '/api/v1/users',
        body,
      });

      expect(mockClientManager.executeRequest).toHaveBeenCalledWith(
        'orders',
        expect.objectContaining({
          body,
        })
      );
    });

    it('should return error for non-existent service', async () => {
      mockClientManager.hasService.mockReturnValue(false);

      const result = await tool.execute({
        service: 'nonexistent',
        method: 'GET',
        path: '/api/v1/users',
      });

      expect(result.success).toBe(false);
      expect(result.error?.code).toBe('SERVICE_NOT_FOUND');
      expect(result.error?.message).toContain('nonexistent');
    });

    it('should handle API errors', async () => {
      mockClientManager.hasService.mockReturnValue(true);
      mockClientManager.executeRequest.mockResolvedValue({
        success: false,
        status: 404,
        statusText: 'Not Found',
        headers: {},
        error: {
          code: 'NOT_FOUND',
          message: 'Resource not found',
          details: { path: '/api/v1/users/999' },
          isRetryable: false,
        },
        metadata: {
          duration: 50,
          attempts: 1,
          timestamp: new Date().toISOString(),
        },
      });

      const result = await tool.execute({
        service: 'orders',
        method: 'GET',
        path: '/api/v1/users/999',
      });

      expect(result.success).toBe(false);
      expect(result.statusCode).toBe(404);
      expect(result.error?.code).toBe('RESOURCE_NOT_FOUND');
      expect(result.error?.message).toContain('not found');
    });

    it('should handle validation errors', async () => {
      const result = await tool.execute({
        service: '', // Invalid: empty service
        method: 'GET',
        path: '/api/v1/users',
      });

      expect(result.success).toBe(false);
      expect(result.error?.code).toBe('VALIDATION_ERROR');
    });
  });
});
