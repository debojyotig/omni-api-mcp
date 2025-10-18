import type { AuthProvider, AuthHeaders } from '../../types/auth.js';
import type { AuthConfig } from '../../types/config.js';

/**
 * Bearer token authentication provider
 * Adds Authorization: Bearer <token> header to requests
 */
export class BearerAuthProvider implements AuthProvider {
  /**
   * Get authentication headers for bearer token auth
   */
  getHeaders(config: AuthConfig): AuthHeaders {
    if (config.type !== 'bearer') {
      throw new Error('BearerAuthProvider requires auth type "bearer"');
    }

    // Get token from config or environment variable
    const token = this.resolveToken(config);

    if (!token) {
      throw new Error('Bearer token not found in config or environment variable');
    }

    return {
      Authorization: `Bearer ${token}`,
    };
  }

  /**
   * Validate bearer auth configuration
   */
  validate(config: AuthConfig): boolean {
    if (config.type !== 'bearer') {
      return false;
    }

    // Must have either token or tokenEnvVar
    const hasToken = Boolean(config.token);
    const hasTokenEnvVar = Boolean(config.tokenEnvVar);

    if (!hasToken && !hasTokenEnvVar) {
      return false;
    }

    // If tokenEnvVar is specified, check that it exists in environment
    if (hasTokenEnvVar && config.tokenEnvVar) {
      const envValue = process.env[config.tokenEnvVar];
      if (!envValue) {
        return false;
      }
    }

    return true;
  }

  /**
   * Resolve token from config or environment variable
   */
  private resolveToken(config: AuthConfig & { type: 'bearer' }): string {
    // Direct token takes precedence
    if (config.token) {
      return config.token;
    }

    // Try environment variable
    if (config.tokenEnvVar) {
      const envValue = process.env[config.tokenEnvVar];
      if (envValue) {
        return envValue;
      }
    }

    return '';
  }
}
