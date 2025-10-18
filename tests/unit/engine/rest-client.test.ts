import { describe, it, expect, jest, beforeEach, afterEach } from '@jest/globals';
import axios from 'axios';
import { RESTClient } from '../../../src/engine/rest-client';
import type { ClientConfig, RequestOptions } from '../../../src/types/client';

// Mock axios
jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('RESTClient', () => {
  let client: RESTClient;
  let mockAxiosInstance: any;

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();

    // Create mock axios instance
    mockAxiosInstance = {
      request: jest.fn(),
      interceptors: {
        request: {
          use: jest.fn(),
        },
        response: {
          use: jest.fn(),
        },
      },
    };

    mockedAxios.create.mockReturnValue(mockAxiosInstance);

    // Create client
    const config: ClientConfig = {
      baseUrl: 'https://api.example.com',
      timeout: 5000,
      retries: 3,
    };

    client = new RESTClient(config);
  });

  describe('Constructor', () => {
    it('should create axios instance with correct config', () => {
      expect(mockedAxios.create).toHaveBeenCalledWith({
        baseURL: 'https://api.example.com',
        timeout: 5000,
        headers: {},
      });
    });

    it('should set up axios interceptors', () => {
      expect(mockAxiosInstance.interceptors.request.use).toHaveBeenCalled();
      expect(mockAxiosInstance.interceptors.response.use).toHaveBeenCalled();
    });
  });

  describe('request', () => {
    it('should make successful GET request', async () => {
      const mockResponse = {
        status: 200,
        statusText: 'OK',
        headers: { 'content-type': 'application/json' },
        data: { message: 'success' },
      };

      mockAxiosInstance.request.mockResolvedValueOnce(mockResponse);

      const options: RequestOptions = {
        method: 'GET',
        path: '/users',
      };

      const response = await client.request(options);

      expect(response.success).toBe(true);
      expect(response.status).toBe(200);
      expect(response.data).toEqual({ message: 'success' });
      expect(response.metadata.attempts).toBe(1);
    });

    it('should make successful POST request with body', async () => {
      const mockResponse = {
        status: 201,
        statusText: 'Created',
        headers: {},
        data: { id: 123 },
      };

      mockAxiosInstance.request.mockResolvedValueOnce(mockResponse);

      const options: RequestOptions = {
        method: 'POST',
        path: '/users',
        body: { name: 'Test User' },
        headers: { 'Content-Type': 'application/json' },
      };

      const response = await client.request(options);

      expect(response.success).toBe(true);
      expect(response.status).toBe(201);
      expect(mockAxiosInstance.request).toHaveBeenCalledWith(
        expect.objectContaining({
          method: 'POST',
          url: '/users',
          data: { name: 'Test User' },
        })
      );
    });

    it('should include query parameters', async () => {
      const mockResponse = {
        status: 200,
        statusText: 'OK',
        headers: {},
        data: [],
      };

      mockAxiosInstance.request.mockResolvedValueOnce(mockResponse);

      const options: RequestOptions = {
        method: 'GET',
        path: '/users',
        params: { page: 1, limit: 10 },
      };

      await client.request(options);

      expect(mockAxiosInstance.request).toHaveBeenCalledWith(
        expect.objectContaining({
          params: { page: 1, limit: 10 },
        })
      );
    });
  });

  describe('Retry Logic', () => {
    it('should retry on 503 status code', async () => {
      const error = {
        isAxiosError: true,
        response: { status: 503 },
        code: 'ERR_BAD_RESPONSE',
        message: 'Service Unavailable',
      };

      const mockResponse = {
        status: 200,
        statusText: 'OK',
        headers: {},
        data: { message: 'success' },
      };

      // Fail twice, then succeed
      mockAxiosInstance.request
        .mockRejectedValueOnce(error)
        .mockRejectedValueOnce(error)
        .mockResolvedValueOnce(mockResponse);

      mockedAxios.isAxiosError.mockReturnValue(true);

      const options: RequestOptions = {
        method: 'GET',
        path: '/status',
      };

      const response = await client.request(options);

      expect(response.success).toBe(true);
      expect(response.metadata.attempts).toBe(3);
      expect(mockAxiosInstance.request).toHaveBeenCalledTimes(3);
    });

    it('should retry on network errors', async () => {
      const error = {
        isAxiosError: true,
        code: 'ECONNRESET',
        message: 'Connection reset',
      };

      const mockResponse = {
        status: 200,
        statusText: 'OK',
        headers: {},
        data: { message: 'success' },
      };

      mockAxiosInstance.request
        .mockRejectedValueOnce(error)
        .mockResolvedValueOnce(mockResponse);

      mockedAxios.isAxiosError.mockReturnValue(true);

      const options: RequestOptions = {
        method: 'GET',
        path: '/data',
      };

      const response = await client.request(options);

      expect(response.success).toBe(true);
      expect(response.metadata.attempts).toBe(2);
    });

    it('should not retry on 404 status code', async () => {
      const error = {
        isAxiosError: true,
        response: { status: 404, data: { error: 'Not Found' } },
        code: 'ERR_BAD_REQUEST',
        message: 'Not Found',
      };

      mockAxiosInstance.request.mockRejectedValueOnce(error);
      mockedAxios.isAxiosError.mockReturnValue(true);

      const options: RequestOptions = {
        method: 'GET',
        path: '/nonexistent',
      };

      const response = await client.request(options);

      expect(response.success).toBe(false);
      expect(response.metadata.attempts).toBe(1);
      expect(mockAxiosInstance.request).toHaveBeenCalledTimes(1);
    });

    it('should stop retrying after max attempts', async () => {
      const error = {
        isAxiosError: true,
        response: { status: 503 },
        code: 'ERR_BAD_RESPONSE',
        message: 'Service Unavailable',
      };

      mockAxiosInstance.request.mockRejectedValue(error);
      mockedAxios.isAxiosError.mockReturnValue(true);

      const options: RequestOptions = {
        method: 'GET',
        path: '/failing',
        retries: 2, // Override default
      };

      const response = await client.request(options);

      expect(response.success).toBe(false);
      expect(response.metadata.attempts).toBe(3); // 1 initial + 2 retries
      expect(mockAxiosInstance.request).toHaveBeenCalledTimes(3);
    });
  });

  describe('Error Handling', () => {
    it('should normalize axios errors', async () => {
      const error = new Error('Request failed') as any;
      error.isAxiosError = true;
      error.response = {
        status: 400,
        data: { error: 'Bad Request' },
      };
      error.code = 'ERR_BAD_REQUEST';

      mockAxiosInstance.request.mockRejectedValueOnce(error);
      mockedAxios.isAxiosError.mockImplementation((e: any): e is any => e?.isAxiosError === true);

      const options: RequestOptions = {
        method: 'POST',
        path: '/users',
      };

      const response = await client.request(options);

      expect(response.success).toBe(false);
      expect(response.error).toBeDefined();
      expect(response.error!.code).toBe('ERR_BAD_REQUEST');
      expect(response.error!.statusCode).toBe(400);
      expect(response.error!.details).toEqual({ error: 'Bad Request' });
    });

    it('should handle non-axios errors', async () => {
      const error = new Error('Unknown error');

      mockAxiosInstance.request.mockRejectedValueOnce(error);
      mockedAxios.isAxiosError.mockReturnValue(false);

      const options: RequestOptions = {
        method: 'GET',
        path: '/test',
      };

      const response = await client.request(options);

      expect(response.success).toBe(false);
      expect(response.error).toBeDefined();
      expect(response.error!.code).toBe('UNKNOWN_ERROR');
      expect(response.error!.message).toBe('Unknown error');
    });
  });

  describe('Interceptors', () => {
    it('should allow adding request interceptors', async () => {
      const mockResponse = {
        status: 200,
        statusText: 'OK',
        headers: {},
        data: {},
      };

      mockAxiosInstance.request.mockResolvedValueOnce(mockResponse);

      const interceptor = jest.fn((context: any) => {
        context.config.headers = { ...context.config.headers, 'X-Custom': 'test' };
        return context;
      }) as any;

      client.addRequestInterceptor(interceptor);

      const options: RequestOptions = {
        method: 'GET',
        path: '/test',
      };

      await client.request(options);

      expect(interceptor).toHaveBeenCalled();
    });

    it('should allow adding response interceptors', async () => {
      const mockResponse = {
        status: 200,
        statusText: 'OK',
        headers: {},
        data: { test: 'data' },
      };

      mockAxiosInstance.request.mockResolvedValueOnce(mockResponse);

      const interceptor = jest.fn((context: any) => context) as any;

      client.addResponseInterceptor(interceptor);

      const options: RequestOptions = {
        method: 'GET',
        path: '/test',
      };

      await client.request(options);

      expect(interceptor).toHaveBeenCalled();
    });
  });

  describe('Configuration', () => {
    it('should return client configuration', () => {
      const config = client.getConfig();

      expect(config.baseUrl).toBe('https://api.example.com');
      expect(config.timeout).toBe(5000);
      expect(config.retries).toBe(3);
    });

    it('should return retry configuration', () => {
      const retryConfig = client.getRetryConfig();

      expect(retryConfig.maxRetries).toBe(3);
      expect(retryConfig.initialDelay).toBe(1000);
      expect(retryConfig.backoffFactor).toBe(2);
    });

    it('should allow custom retry configuration', () => {
      const customConfig: ClientConfig = {
        baseUrl: 'https://api.test.com',
        timeout: 10000,
        retries: 5,
      };

      const customClient = new RESTClient(customConfig, {
        maxRetries: 5,
        initialDelay: 2000,
      });

      const retryConfig = customClient.getRetryConfig();

      expect(retryConfig.maxRetries).toBe(5);
      expect(retryConfig.initialDelay).toBe(2000);
    });
  });
});
