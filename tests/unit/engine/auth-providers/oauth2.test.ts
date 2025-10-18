/**
 * Unit tests for OAuth2AuthProvider
 */

import axios from 'axios';
import { OAuth2AuthProvider } from '../../../../src/engine/auth-providers/oauth2';
import type { OAuth2Auth } from '../../../../src/types/config';

// Mock axios
jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('OAuth2AuthProvider', () => {
  let provider: OAuth2AuthProvider;

  beforeEach(() => {
    provider = new OAuth2AuthProvider();
    // Clear environment variables
    delete process.env.TEST_CLIENT_ID;
    delete process.env.TEST_CLIENT_SECRET;
    // Clear mocks
    jest.clearAllMocks();
  });

  describe('getHeaders', () => {
    it('should return headers with access token', async () => {
      const config: OAuth2Auth = {
        type: 'oauth2',
        tokenUrl: 'https://auth.example.com/token',
        clientId: 'test-client',
        clientSecret: 'test-secret',
      };

      mockedAxios.post.mockResolvedValueOnce({
        data: {
          access_token: 'test-access-token',
          expires_in: 3600,
        },
      });

      const headers = await provider.getHeaders(config);

      expect(headers).toEqual({
        Authorization: 'Bearer test-access-token',
      });

      expect(mockedAxios.post).toHaveBeenCalledWith(
        'https://auth.example.com/token',
        {
          grant_type: 'client_credentials',
          client_id: 'test-client',
          client_secret: 'test-secret',
        },
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        }
      );
    });

    it('should include scope in token request if specified', async () => {
      const config: OAuth2Auth = {
        type: 'oauth2',
        tokenUrl: 'https://auth.example.com/token',
        clientId: 'test-client',
        clientSecret: 'test-secret',
        scope: 'read write',
      };

      mockedAxios.post.mockResolvedValueOnce({
        data: {
          access_token: 'scoped-token',
          expires_in: 3600,
        },
      });

      await provider.getHeaders(config);

      expect(mockedAxios.post).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          scope: 'read write',
        }),
        expect.any(Object)
      );
    });

    it('should resolve client ID and secret from environment variables', async () => {
      process.env.TEST_CLIENT_ID = 'env-client-id';
      process.env.TEST_CLIENT_SECRET = 'env-secret';

      const config: OAuth2Auth = {
        type: 'oauth2',
        tokenUrl: 'https://auth.example.com/token',
        clientIdEnvVar: 'TEST_CLIENT_ID',
        clientSecretEnvVar: 'TEST_CLIENT_SECRET',
      };

      mockedAxios.post.mockResolvedValueOnce({
        data: {
          access_token: 'env-token',
          expires_in: 3600,
        },
      });

      await provider.getHeaders(config);

      expect(mockedAxios.post).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          client_id: 'env-client-id',
          client_secret: 'env-secret',
        }),
        expect.any(Object)
      );
    });

    it('should cache and reuse valid tokens', async () => {
      const config: OAuth2Auth = {
        type: 'oauth2',
        tokenUrl: 'https://auth.example.com/token',
        clientId: 'test-client',
        clientSecret: 'test-secret',
      };

      mockedAxios.post.mockResolvedValueOnce({
        data: {
          access_token: 'cached-token',
          expires_in: 3600, // 1 hour
        },
      });

      // First call - should request token
      const headers1 = await provider.getHeaders(config);
      expect(headers1.Authorization).toBe('Bearer cached-token');
      expect(mockedAxios.post).toHaveBeenCalledTimes(1);

      // Second call - should use cached token
      const headers2 = await provider.getHeaders(config);
      expect(headers2.Authorization).toBe('Bearer cached-token');
      expect(mockedAxios.post).toHaveBeenCalledTimes(1); // Still 1
    });

    it('should refresh expired tokens', async () => {
      const config: OAuth2Auth = {
        type: 'oauth2',
        tokenUrl: 'https://auth.example.com/token',
        clientId: 'test-client',
        clientSecret: 'test-secret',
      };

      // First token - expires in 1 second
      mockedAxios.post.mockResolvedValueOnce({
        data: {
          access_token: 'old-token',
          expires_in: 1,
        },
      });

      // First call
      const headers1 = await provider.getHeaders(config);
      expect(headers1.Authorization).toBe('Bearer old-token');

      // Wait for token to expire
      await new Promise(resolve => setTimeout(resolve, 1100));

      // Second token - new token
      mockedAxios.post.mockResolvedValueOnce({
        data: {
          access_token: 'new-token',
          expires_in: 3600,
        },
      });

      // Second call - should request new token
      const headers2 = await provider.getHeaders(config);
      expect(headers2.Authorization).toBe('Bearer new-token');
      expect(mockedAxios.post).toHaveBeenCalledTimes(2);
    });

    it('should throw error if token request fails', async () => {
      const config: OAuth2Auth = {
        type: 'oauth2',
        tokenUrl: 'https://auth.example.com/token',
        clientId: 'test-client',
        clientSecret: 'wrong-secret',
      };

      const error: any = {
        isAxiosError: true,
        response: {
          status: 401,
          data: { error: 'invalid_client' },
        },
      };

      mockedAxios.post.mockRejectedValueOnce(error);
      (mockedAxios.isAxiosError as any) = jest.fn().mockReturnValue(true);

      await expect(provider.getHeaders(config)).rejects.toThrow(
        'OAuth2 token request failed (401)'
      );
    });

    it('should throw error if no access token in response', async () => {
      const config: OAuth2Auth = {
        type: 'oauth2',
        tokenUrl: 'https://auth.example.com/token',
        clientId: 'test-client',
        clientSecret: 'test-secret',
      };

      mockedAxios.post.mockResolvedValueOnce({
        data: {
          // Missing access_token
          expires_in: 3600,
        },
      });

      await expect(provider.getHeaders(config)).rejects.toThrow(
        'No access_token in OAuth2 response'
      );
    });

    it('should throw error for wrong auth type', async () => {
      const config: any = {
        type: 'bearer',
        token: 'some-token',
      };

      await expect(provider.getHeaders(config)).rejects.toThrow(
        'OAuth2AuthProvider requires auth type "oauth2"'
      );
    });

    it('should throw error if credentials not found', async () => {
      const config: OAuth2Auth = {
        type: 'oauth2',
        tokenUrl: 'https://auth.example.com/token',
        clientIdEnvVar: 'NON_EXISTENT_ID',
        clientSecretEnvVar: 'NON_EXISTENT_SECRET',
      };

      await expect(provider.getHeaders(config)).rejects.toThrow(
        'Client ID and secret not found in config or environment variables'
      );
    });
  });

  describe('validate', () => {
    it('should validate config with direct credentials', () => {
      const config: OAuth2Auth = {
        type: 'oauth2',
        tokenUrl: 'https://auth.example.com/token',
        clientId: 'client',
        clientSecret: 'secret',
      };

      expect(provider.validate(config)).toBe(true);
    });

    it('should validate config with environment variables', () => {
      process.env.TEST_CLIENT_ID = 'client';
      process.env.TEST_CLIENT_SECRET = 'secret';

      const config: OAuth2Auth = {
        type: 'oauth2',
        tokenUrl: 'https://auth.example.com/token',
        clientIdEnvVar: 'TEST_CLIENT_ID',
        clientSecretEnvVar: 'TEST_CLIENT_SECRET',
      };

      expect(provider.validate(config)).toBe(true);
    });

    it('should validate config with scope', () => {
      const config: OAuth2Auth = {
        type: 'oauth2',
        tokenUrl: 'https://auth.example.com/token',
        clientId: 'client',
        clientSecret: 'secret',
        scope: 'read write',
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

    it('should reject config without tokenUrl', () => {
      const config: any = {
        type: 'oauth2',
        clientId: 'client',
        clientSecret: 'secret',
      };

      expect(provider.validate(config)).toBe(false);
    });

    it('should reject config without client ID', () => {
      const config: OAuth2Auth = {
        type: 'oauth2',
        tokenUrl: 'https://auth.example.com/token',
        clientSecret: 'secret',
      } as any;

      expect(provider.validate(config)).toBe(false);
    });

    it('should reject config without client secret', () => {
      const config: OAuth2Auth = {
        type: 'oauth2',
        tokenUrl: 'https://auth.example.com/token',
        clientId: 'client',
      } as any;

      expect(provider.validate(config)).toBe(false);
    });

    it('should reject config with missing client ID env var', () => {
      process.env.TEST_CLIENT_SECRET = 'secret';

      const config: OAuth2Auth = {
        type: 'oauth2',
        tokenUrl: 'https://auth.example.com/token',
        clientIdEnvVar: 'NON_EXISTENT_ID',
        clientSecretEnvVar: 'TEST_CLIENT_SECRET',
      };

      expect(provider.validate(config)).toBe(false);
    });

    it('should reject config with missing client secret env var', () => {
      process.env.TEST_CLIENT_ID = 'client';

      const config: OAuth2Auth = {
        type: 'oauth2',
        tokenUrl: 'https://auth.example.com/token',
        clientIdEnvVar: 'TEST_CLIENT_ID',
        clientSecretEnvVar: 'NON_EXISTENT_SECRET',
      };

      expect(provider.validate(config)).toBe(false);
    });
  });

  describe('clearCache', () => {
    it('should clear all cached tokens', async () => {
      const config: OAuth2Auth = {
        type: 'oauth2',
        tokenUrl: 'https://auth.example.com/token',
        clientId: 'test-client',
        clientSecret: 'test-secret',
      };

      mockedAxios.post.mockResolvedValue({
        data: {
          access_token: 'token',
          expires_in: 3600,
        },
      });

      // Get token (caches it)
      await provider.getHeaders(config);
      expect(mockedAxios.post).toHaveBeenCalledTimes(1);

      // Get again (uses cache)
      await provider.getHeaders(config);
      expect(mockedAxios.post).toHaveBeenCalledTimes(1);

      // Clear cache
      provider.clearCache();

      // Get again (requests new token)
      await provider.getHeaders(config);
      expect(mockedAxios.post).toHaveBeenCalledTimes(2);
    });
  });
});
