import type { AuthProvider, AuthHeaders } from '../../types/auth.js';
import type { AuthConfig } from '../../types/config.js';

/**
 * No Authentication Provider
 * Used for public APIs that don't require authentication
 * Also handles custom headers with environment variable placeholders
 */
export class NoneAuthProvider implements AuthProvider {
  /**
   * Returns headers, resolving environment variable placeholders if present
   */
  getHeaders(config: AuthConfig): AuthHeaders {
    // Check if this is a custom auth config with headers
    if (config.type === 'custom') {
      const customConfig = config as any;

      // If headers are provided, resolve environment variable placeholders
      if (customConfig.headers && typeof customConfig.headers === 'object') {
        return this.resolveHeaderPlaceholders(customConfig.headers);
      }
    }

    return {};
  }

  /**
   * Resolves environment variable placeholders in header values
   * Supports ${ENV_VAR_NAME} syntax
   */
  private resolveHeaderPlaceholders(headers: Record<string, string>): AuthHeaders {
    const resolved: AuthHeaders = {};

    for (const [key, value] of Object.entries(headers)) {
      if (typeof value === 'string') {
        // Match ${VAR_NAME} pattern
        const matches = value.match(/\$\{([^}]+)\}/g);

        if (matches) {
          let resolvedValue = value;

          for (const match of matches) {
            // Extract variable name from ${VAR_NAME}
            const varName = match.slice(2, -1);
            const envValue = process.env[varName];

            if (envValue) {
              resolvedValue = resolvedValue.replace(match, envValue);
            } else {
              console.warn(`Environment variable ${varName} not found for header ${key}`);
            }
          }

          resolved[key] = resolvedValue;
        } else {
          // No placeholders, use as-is
          resolved[key] = value;
        }
      }
    }

    return resolved;
  }

  /**
   * Always validates as true since no auth is required
   */
  validate(_config: AuthConfig): boolean {
    return true;
  }
}
