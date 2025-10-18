import { RESTClient } from './rest-client.js';
import { AuthManager } from './auth-manager.js';
import type { ServiceRegistry, ServiceConfig } from '../types/config.js';
import type { RequestOptions, APIResponse, ClientConfig, RequestContext } from '../types/client.js';

/**
 * APIClientManager - Manages REST client instances for all configured services
 */
export class APIClientManager {
  private clients: Map<string, RESTClient> = new Map();
  private registry: ServiceRegistry;
  private authManager: AuthManager;

  constructor(registry: ServiceRegistry, authManager?: AuthManager) {
    this.registry = registry;
    this.authManager = authManager || new AuthManager(registry);
  }

  /**
   * Get or create a REST client for a service
   */
  getClient(serviceId: string): RESTClient {
    // Return existing client if available
    if (this.clients.has(serviceId)) {
      return this.clients.get(serviceId)!;
    }

    // Get service configuration
    const serviceConfig = this.registry.services[serviceId];
    if (!serviceConfig) {
      throw new Error(`Service not found: ${serviceId}`);
    }

    if (!serviceConfig.enabled) {
      throw new Error(`Service is disabled: ${serviceId}`);
    }

    if (serviceConfig.type !== 'rest') {
      throw new Error(`Service is not a REST service: ${serviceId} (type: ${serviceConfig.type})`);
    }

    // Create and cache client
    const client = this.createClient(serviceId, serviceConfig);
    this.clients.set(serviceId, client);

    return client;
  }

  /**
   * Create a REST client from service configuration
   */
  private createClient(serviceId: string, serviceConfig: ServiceConfig): RESTClient {
    if (!serviceConfig.baseUrl) {
      throw new Error(`Service baseUrl is required for REST services: ${serviceConfig.name}`);
    }

    const clientConfig: ClientConfig = {
      baseUrl: serviceConfig.baseUrl,
      timeout: serviceConfig.timeout || 30000,
      retries: serviceConfig.retries ?? 3,
      headers: {},
    };

    const client = new RESTClient(clientConfig);

    // Add auth interceptor to inject authentication headers
    client.addRequestInterceptor(async (context: RequestContext) => {
      try {
        const authHeaders = await this.authManager.getAuthHeaders(serviceId);
        context.config.headers = {
          ...context.config.headers,
          ...authHeaders,
        };
      } catch (error) {
        // Log auth error but don't fail the request
        console.error(`Failed to get auth headers for service ${serviceId}:`, error);
      }
      return context;
    });

    return client;
  }

  /**
   * Execute a request on a specific service
   */
  async executeRequest<T = any>(
    serviceId: string,
    options: RequestOptions
  ): Promise<APIResponse<T>> {
    const client = this.getClient(serviceId);
    return client.request<T>(options);
  }

  /**
   * Check if a service is available
   */
  hasService(serviceId: string): boolean {
    const service = this.registry.services[serviceId];
    return service !== undefined && service.enabled && service.type === 'rest';
  }

  /**
   * Get all available REST service IDs
   */
  getAvailableServices(): string[] {
    return Object.entries(this.registry.services)
      .filter(([_, config]) => config.enabled && config.type === 'rest')
      .map(([id]) => id);
  }

  /**
   * Get service configuration
   */
  getServiceConfig(serviceId: string): ServiceConfig | undefined {
    return this.registry.services[serviceId];
  }

  /**
   * Close a specific client
   */
  closeClient(serviceId: string): void {
    this.clients.delete(serviceId);
  }

  /**
   * Close all clients
   */
  closeAll(): void {
    this.clients.clear();
  }

  /**
   * Get client statistics
   */
  getStats(): {
    totalServices: number;
    enabledServices: number;
    restServices: number;
    activeClients: number;
  } {
    const allServices = Object.values(this.registry.services);
    const enabledServices = allServices.filter((s) => s.enabled);
    const restServices = enabledServices.filter((s) => s.type === 'rest');

    return {
      totalServices: allServices.length,
      enabledServices: enabledServices.length,
      restServices: restServices.length,
      activeClients: this.clients.size,
    };
  }

  /**
   * Get the authentication manager
   */
  getAuthManager(): AuthManager {
    return this.authManager;
  }
}
