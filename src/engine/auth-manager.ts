import { BearerAuthProvider } from './auth-providers/bearer.js';
import { ApiKeyAuthProvider } from './auth-providers/api-key.js';
import { BasicAuthProvider } from './auth-providers/basic.js';
import { OAuth2AuthProvider } from './auth-providers/oauth2.js';
import { NoneAuthProvider } from './auth-providers/none.js';
import type { AuthProvider, AuthHeaders } from '../types/auth.js';
import type { ServiceRegistry, AuthConfig } from '../types/config.js';

/**
 * AuthManager - Manages authentication for all services
 * Provides a centralized way to get auth headers for requests
 */
export class AuthManager {
  private providers: Map<string, AuthProvider> = new Map();
  private registry: ServiceRegistry;

  constructor(registry: ServiceRegistry) {
    this.registry = registry;

    // Register built-in auth providers
    this.registerProvider('bearer', new BearerAuthProvider());
    this.registerProvider('apiKey', new ApiKeyAuthProvider());
    this.registerProvider('basic', new BasicAuthProvider());
    this.registerProvider('oauth2', new OAuth2AuthProvider());
    this.registerProvider('none', new NoneAuthProvider());
  }

  /**
   * Register an auth provider for a specific type
   */
  registerProvider(type: string, provider: AuthProvider): void {
    this.providers.set(type, provider);
  }

  /**
   * Get authentication headers for a service
   */
  async getAuthHeaders(serviceId: string): Promise<AuthHeaders> {
    const serviceConfig = this.registry.services[serviceId];

    if (!serviceConfig) {
      throw new Error(`Service not found: ${serviceId}`);
    }

    if (!serviceConfig.enabled) {
      throw new Error(`Service is disabled: ${serviceId}`);
    }

    return this.getAuthHeadersForConfig(serviceConfig.auth);
  }

  /**
   * Get authentication headers for a specific auth configuration
   */
  async getAuthHeadersForConfig(authConfig: AuthConfig): Promise<AuthHeaders> {
    // For custom auth, use the customProvider field
    let providerType: string = authConfig.type;
    if (authConfig.type === 'custom' && 'customProvider' in authConfig) {
      providerType = (authConfig as any).customProvider;
    }

    const provider = this.providers.get(providerType);

    if (!provider) {
      throw new Error(`No auth provider registered for type: ${providerType}`);
    }

    // Validate the configuration if the provider has a validate method
    if (provider.validate && !provider.validate(authConfig)) {
      throw new Error(`Invalid auth configuration for type: ${providerType}`);
    }

    // Get headers from the provider
    const headers = await provider.getHeaders(authConfig);

    return headers;
  }

  /**
   * Validate that a service's auth configuration is valid
   */
  validateServiceAuth(serviceId: string): boolean {
    const serviceConfig = this.registry.services[serviceId];

    if (!serviceConfig) {
      return false;
    }

    const provider = this.providers.get(serviceConfig.auth.type);

    if (!provider) {
      return false;
    }

    if (provider.validate) {
      return provider.validate(serviceConfig.auth);
    }

    // If no validate method, assume valid
    return true;
  }

  /**
   * Get registered auth provider types
   */
  getRegisteredProviderTypes(): string[] {
    return Array.from(this.providers.keys());
  }

  /**
   * Check if a provider is registered for a specific type
   */
  hasProvider(type: string): boolean {
    return this.providers.has(type);
  }
}
