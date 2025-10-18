import type { AuthProvider, AuthHeaders } from '../../types/auth.js';
import type { AuthConfig, ApiKeyAuth } from '../../types/config.js';

/**
 * API Key authentication provider
 * Supports both header-based and query parameter-based API key authentication
 */
export class ApiKeyAuthProvider implements AuthProvider {
  /**
   * Get authentication headers/params for API key auth
   */
  getHeaders(config: AuthConfig): AuthHeaders {
    if (config.type !== 'apiKey') {
      throw new Error('ApiKeyAuthProvider requires auth type "apiKey"');
    }

    const apiKeyConfig = config as ApiKeyAuth;

    // Get API key from config or environment variable
    const apiKey = this.resolveApiKey(apiKeyConfig);

    if (!apiKey) {
      throw new Error('API key not found in config or environment variable');
    }

    // Determine header name (default: X-API-Key)
    const headerName = apiKeyConfig.apiKeyHeader || 'X-API-Key';

    return {
      [headerName]: apiKey,
    };
  }

  /**
   * Validate API key auth configuration
   */
  validate(config: AuthConfig): boolean {
    if (config.type !== 'apiKey') {
      return false;
    }

    const apiKeyConfig = config as ApiKeyAuth;

    // Must have either apiKey or apiKeyEnvVar
    const hasApiKey = Boolean(apiKeyConfig.apiKey);
    const hasApiKeyEnvVar = Boolean(apiKeyConfig.apiKeyEnvVar);

    if (!hasApiKey && !hasApiKeyEnvVar) {
      return false;
    }

    // If apiKeyEnvVar is specified, check that it exists in environment
    if (hasApiKeyEnvVar && apiKeyConfig.apiKeyEnvVar) {
      const envValue = process.env[apiKeyConfig.apiKeyEnvVar];
      if (!envValue) {
        return false;
      }
    }

    return true;
  }

  /**
   * Resolve API key from config or environment variable
   */
  private resolveApiKey(config: ApiKeyAuth): string {
    // Direct API key takes precedence
    if (config.apiKey) {
      return config.apiKey;
    }

    // Try environment variable
    if (config.apiKeyEnvVar) {
      const envValue = process.env[config.apiKeyEnvVar];
      if (envValue) {
        return envValue;
      }
    }

    return '';
  }
}
