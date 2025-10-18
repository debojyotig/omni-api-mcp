import axios from 'axios';
import type { AuthProvider, AuthHeaders, TokenInfo } from '../../types/auth.js';
import type { AuthConfig, OAuth2Auth } from '../../types/config.js';

/**
 * OAuth2 authentication provider
 * Supports client credentials flow with automatic token refresh
 */
export class OAuth2AuthProvider implements AuthProvider {
  private tokenCache: Map<string, TokenInfo> = new Map();

  /**
   * Get authentication headers for OAuth2
   */
  async getHeaders(config: AuthConfig): Promise<AuthHeaders> {
    if (config.type !== 'oauth2') {
      throw new Error('OAuth2AuthProvider requires auth type "oauth2"');
    }

    const oauth2Config = config as OAuth2Auth;

    // Get or refresh token
    const token = await this.getValidToken(oauth2Config);

    return {
      Authorization: `Bearer ${token}`,
    };
  }

  /**
   * Validate OAuth2 auth configuration
   */
  validate(config: AuthConfig): boolean {
    if (config.type !== 'oauth2') {
      return false;
    }

    const oauth2Config = config as OAuth2Auth;

    // Must have tokenUrl
    if (!oauth2Config.tokenUrl) {
      return false;
    }

    // Must have client ID (direct or env var)
    const hasClientId = Boolean(oauth2Config.clientId);
    const hasClientIdEnvVar = Boolean(oauth2Config.clientIdEnvVar);

    if (!hasClientId && !hasClientIdEnvVar) {
      return false;
    }

    // Must have client secret (direct or env var)
    const hasClientSecret = Boolean(oauth2Config.clientSecret);
    const hasClientSecretEnvVar = Boolean(oauth2Config.clientSecretEnvVar);

    if (!hasClientSecret && !hasClientSecretEnvVar) {
      return false;
    }

    // If env vars are specified, check that they exist
    if (hasClientIdEnvVar && oauth2Config.clientIdEnvVar) {
      const envValue = process.env[oauth2Config.clientIdEnvVar];
      if (!envValue) {
        return false;
      }
    }

    if (hasClientSecretEnvVar && oauth2Config.clientSecretEnvVar) {
      const envValue = process.env[oauth2Config.clientSecretEnvVar];
      if (!envValue) {
        return false;
      }
    }

    return true;
  }

  /**
   * Get a valid token, refreshing if necessary
   */
  private async getValidToken(config: OAuth2Auth): Promise<string> {
    const cacheKey = this.getCacheKey(config);

    // Check if we have a cached token
    const cached = this.tokenCache.get(cacheKey);

    if (cached && this.isTokenValid(cached)) {
      return cached.token;
    }

    // Request a new token
    const tokenInfo = await this.requestToken(config);

    // Cache the token
    this.tokenCache.set(cacheKey, tokenInfo);

    return tokenInfo.token;
  }

  /**
   * Check if a token is still valid
   */
  private isTokenValid(tokenInfo: TokenInfo): boolean {
    if (!tokenInfo.expiresAt) {
      // No expiry set, assume valid for now
      return true;
    }

    // Add 60 second buffer before expiry
    const now = Date.now();
    const expiryWithBuffer = tokenInfo.expiresAt - 60000;

    return now < expiryWithBuffer;
  }

  /**
   * Request a new access token from the OAuth2 server
   */
  private async requestToken(config: OAuth2Auth): Promise<TokenInfo> {
    const clientId = this.resolveClientId(config);
    const clientSecret = this.resolveClientSecret(config);

    if (!clientId || !clientSecret) {
      throw new Error('Client ID and secret not found in config or environment variables');
    }

    try {
      const response = await axios.post(
        config.tokenUrl,
        {
          grant_type: 'client_credentials',
          client_id: clientId,
          client_secret: clientSecret,
          ...(config.scope && { scope: config.scope }),
        },
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        }
      );

      const { access_token, expires_in, refresh_token } = response.data;

      if (!access_token) {
        throw new Error('No access_token in OAuth2 response');
      }

      // Calculate expiry time
      const expiresAt = expires_in
        ? Date.now() + expires_in * 1000
        : undefined;

      return {
        token: access_token,
        expiresAt,
        refreshToken: refresh_token,
      };
    } catch (error: any) {
      // Re-throw our own errors as-is
      if (error.message === 'No access_token in OAuth2 response') {
        throw error;
      }

      // Handle Axios errors
      if (axios.isAxiosError(error)) {
        const status = error.response?.status;
        const data = error.response?.data;
        throw new Error(
          `OAuth2 token request failed (${status}): ${JSON.stringify(data)}`
        );
      }
      throw error;
    }
  }

  /**
   * Generate cache key for token storage
   */
  private getCacheKey(config: OAuth2Auth): string {
    const clientId = this.resolveClientId(config);
    const scope = config.scope || 'default';
    return `${config.tokenUrl}:${clientId}:${scope}`;
  }

  /**
   * Resolve client ID from config or environment variable
   */
  private resolveClientId(config: OAuth2Auth): string {
    if (config.clientId) {
      return config.clientId;
    }

    if (config.clientIdEnvVar) {
      const envValue = process.env[config.clientIdEnvVar];
      if (envValue) {
        return envValue;
      }
    }

    return '';
  }

  /**
   * Resolve client secret from config or environment variable
   */
  private resolveClientSecret(config: OAuth2Auth): string {
    if (config.clientSecret) {
      return config.clientSecret;
    }

    if (config.clientSecretEnvVar) {
      const envValue = process.env[config.clientSecretEnvVar];
      if (envValue) {
        return envValue;
      }
    }

    return '';
  }

  /**
   * Clear cached tokens (useful for testing or manual refresh)
   */
  clearCache(): void {
    this.tokenCache.clear();
  }

  /**
   * Clear cached token for specific configuration
   */
  clearTokenCache(config: OAuth2Auth): void {
    const cacheKey = this.getCacheKey(config);
    this.tokenCache.delete(cacheKey);
  }
}
