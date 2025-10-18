import type { AuthProvider, AuthHeaders } from '../../types/auth.js';
import type { AuthConfig } from '../../types/config.js';

/**
 * No Authentication Provider
 * Used for public APIs that don't require authentication
 */
export class NoneAuthProvider implements AuthProvider {
  /**
   * Returns empty headers (no authentication)
   */
  getHeaders(_config: AuthConfig): AuthHeaders {
    return {};
  }

  /**
   * Always validates as true since no auth is required
   */
  validate(_config: AuthConfig): boolean {
    return true;
  }
}
