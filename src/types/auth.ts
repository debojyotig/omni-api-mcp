/**
 * Type definitions for authentication
 */

import type { AuthConfig } from './config.js';

/**
 * Authentication headers to be added to requests
 */
export type AuthHeaders = Record<string, string>;

/**
 * Authentication provider interface
 * Each auth type (bearer, API key, etc.) implements this interface
 */
export interface AuthProvider {
  /**
   * Get authentication headers for a request
   */
  getHeaders(config: AuthConfig): Promise<AuthHeaders> | AuthHeaders;

  /**
   * Validate that the auth configuration is valid
   */
  validate?(config: AuthConfig): boolean;
}

/**
 * Token information for caching and refresh
 */
export interface TokenInfo {
  token: string;
  expiresAt?: number; // Unix timestamp in milliseconds
  refreshToken?: string;
}
