import type { AuthProvider, AuthHeaders } from '../../types/auth.js';
import type { AuthConfig, BasicAuth } from '../../types/config.js';

/**
 * Basic authentication provider
 * Adds Authorization: Basic <base64(username:password)> header to requests
 */
export class BasicAuthProvider implements AuthProvider {
  /**
   * Get authentication headers for basic auth
   */
  getHeaders(config: AuthConfig): AuthHeaders {
    if (config.type !== 'basic') {
      throw new Error('BasicAuthProvider requires auth type "basic"');
    }

    const basicConfig = config as BasicAuth;

    // Get username and password from config or environment variables
    const username = this.resolveUsername(basicConfig);
    const password = this.resolvePassword(basicConfig);

    if (!username || !password) {
      throw new Error('Username and password not found in config or environment variables');
    }

    // Encode credentials as base64
    const credentials = `${username}:${password}`;
    const encoded = Buffer.from(credentials).toString('base64');

    return {
      Authorization: `Basic ${encoded}`,
    };
  }

  /**
   * Validate basic auth configuration
   */
  validate(config: AuthConfig): boolean {
    if (config.type !== 'basic') {
      return false;
    }

    const basicConfig = config as BasicAuth;

    // Must have username (direct or env var)
    const hasUsername = Boolean(basicConfig.username);
    const hasUsernameEnvVar = Boolean(basicConfig.usernameEnvVar);

    if (!hasUsername && !hasUsernameEnvVar) {
      return false;
    }

    // Must have password (direct or env var)
    const hasPassword = Boolean(basicConfig.password);
    const hasPasswordEnvVar = Boolean(basicConfig.passwordEnvVar);

    if (!hasPassword && !hasPasswordEnvVar) {
      return false;
    }

    // If env vars are specified, check that they exist
    if (hasUsernameEnvVar && basicConfig.usernameEnvVar) {
      const envValue = process.env[basicConfig.usernameEnvVar];
      if (!envValue) {
        return false;
      }
    }

    if (hasPasswordEnvVar && basicConfig.passwordEnvVar) {
      const envValue = process.env[basicConfig.passwordEnvVar];
      if (!envValue) {
        return false;
      }
    }

    return true;
  }

  /**
   * Resolve username from config or environment variable
   */
  private resolveUsername(config: BasicAuth): string {
    // Direct username takes precedence
    if (config.username) {
      return config.username;
    }

    // Try environment variable
    if (config.usernameEnvVar) {
      const envValue = process.env[config.usernameEnvVar];
      if (envValue) {
        return envValue;
      }
    }

    return '';
  }

  /**
   * Resolve password from config or environment variable
   */
  private resolvePassword(config: BasicAuth): string {
    // Direct password takes precedence
    if (config.password) {
      return config.password;
    }

    // Try environment variable
    if (config.passwordEnvVar) {
      const envValue = process.env[config.passwordEnvVar];
      if (envValue) {
        return envValue;
      }
    }

    return '';
  }
}
