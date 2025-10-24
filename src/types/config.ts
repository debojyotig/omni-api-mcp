/**
 * Type definitions for service configuration
 * These are derived from the Zod schemas but can be extended with additional runtime types
 */

export interface BearerAuth {
  type: 'bearer';
  token?: string;
  tokenEnvVar?: string;
}

export interface ApiKeyAuth {
  type: 'apiKey';
  apiKey?: string;
  apiKeyEnvVar?: string;
  apiKeyHeader?: string;
  apiKeyParam?: string;
}

export interface BasicAuth {
  type: 'basic';
  username?: string;
  usernameEnvVar?: string;
  password?: string;
  passwordEnvVar?: string;
}

export interface OAuth2Auth {
  type: 'oauth2';
  tokenUrl: string;
  clientId?: string;
  clientIdEnvVar?: string;
  clientSecret?: string;
  clientSecretEnvVar?: string;
  scope?: string;
}

export interface CustomAuth {
  type: 'custom';
  customProvider: string;
  customConfig?: Record<string, any>;
  headers?: Record<string, string>;
}

export type AuthConfig = BearerAuth | ApiKeyAuth | BasicAuth | OAuth2Auth | CustomAuth;

export interface RateLimitConfig {
  requestsPerSecond: number;
  burst?: number;
}

export interface ServiceConfig {
  name: string;
  description?: string;
  type: 'rest' | 'graphql';
  enabled: boolean;

  // Connection details
  baseUrl?: string;
  endpoint?: string;

  // Authentication
  auth: AuthConfig;

  // Optional metadata
  tags?: string[];
  owner?: string;
  documentation?: string;

  // Advanced configuration
  timeout?: number;
  retries?: number;
  rateLimit?: RateLimitConfig;
}

export interface ServiceRegistry {
  version: string;
  services: Record<string, ServiceConfig>;
}

/**
 * Configuration loading options
 */
export interface ConfigLoadOptions {
  configPath?: string;
  validateEnvVars?: boolean;
  allowPartialLoad?: boolean;
}

/**
 * Configuration validation result
 */
export interface ConfigValidationResult {
  valid: boolean;
  errors?: Array<{
    path: string;
    message: string;
  }>;
  warnings?: Array<{
    path: string;
    message: string;
  }>;
}

/**
 * Loaded configuration with metadata
 */
export interface LoadedConfig {
  registry: ServiceRegistry;
  metadata: {
    loadedAt: Date;
    configPath: string;
    serviceCount: number;
    enabledServiceCount: number;
  };
}
