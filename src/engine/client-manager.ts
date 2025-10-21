import { RESTClient } from './rest-client.js';
import { GraphQLClient, GraphQLRequestOptions } from './graphql-client.js';
import { AuthManager } from './auth-manager.js';
import type { ServiceRegistry, ServiceConfig } from '../types/config.js';
import type { RequestOptions, APIResponse, ClientConfig, RequestContext } from '../types/client.js';

/**
 * APIClientManager - Manages REST and GraphQL client instances for all configured services
 */
export class APIClientManager {
  private restClients: Map<string, RESTClient> = new Map();
  private graphqlClients: Map<string, GraphQLClient> = new Map();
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
    if (this.restClients.has(serviceId)) {
      return this.restClients.get(serviceId)!;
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
    const client = this.createRESTClient(serviceId, serviceConfig);
    this.restClients.set(serviceId, client);

    return client;
  }

  /**
   * Get or create a GraphQL client for a service
   */
  getGraphQLClient(serviceId: string): GraphQLClient {
    // Return existing client if available
    if (this.graphqlClients.has(serviceId)) {
      return this.graphqlClients.get(serviceId)!;
    }

    // Get service configuration
    const serviceConfig = this.registry.services[serviceId];
    if (!serviceConfig) {
      throw new Error(`Service not found: ${serviceId}`);
    }

    if (!serviceConfig.enabled) {
      throw new Error(`Service is disabled: ${serviceId}`);
    }

    if (serviceConfig.type !== 'graphql') {
      throw new Error(`Service is not a GraphQL service: ${serviceId} (type: ${serviceConfig.type})`);
    }

    // Create and cache client
    const client = this.createGraphQLClient(serviceId, serviceConfig);
    this.graphqlClients.set(serviceId, client);

    return client;
  }

  /**
   * Create a REST client from service configuration
   */
  private createRESTClient(serviceId: string, serviceConfig: ServiceConfig): RESTClient {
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
   * Create a GraphQL client from service configuration
   */
  private createGraphQLClient(serviceId: string, serviceConfig: ServiceConfig): GraphQLClient {
    const baseUrl = serviceConfig.baseUrl || serviceConfig.endpoint;
    if (!baseUrl) {
      throw new Error(`Service baseUrl or endpoint is required for GraphQL services: ${serviceConfig.name}`);
    }

    const clientConfig: ClientConfig = {
      baseUrl,
      timeout: serviceConfig.timeout || 30000,
      retries: serviceConfig.retries ?? 3,
      headers: {},
    };

    const client = new GraphQLClient(clientConfig);

    // Add auth interceptor to inject authentication headers
    client.addRequestInterceptor(async (context: RequestContext) => {
      try {
        const authHeaders = await this.authManager.getAuthHeaders(serviceId);
        const mergedHeaders = {
          ...context.config.headers,
          ...authHeaders,
        };
        context.config.headers = mergedHeaders;
        // Also update the GraphQL client's headers directly
        // Convert headers to string record for GraphQL client
        const stringHeaders: Record<string, string> = {};
        Object.entries(mergedHeaders).forEach(([key, value]) => {
          if (value !== undefined) {
            stringHeaders[key] = String(value);
          }
        });
        client.setHeaders(stringHeaders);
      } catch (error) {
        // Log auth error but don't fail the request
        console.error(`Failed to get auth headers for service ${serviceId}:`, error);
      }
      return context;
    });

    return client;
  }

  /**
   * Execute a REST request on a specific service
   */
  async executeRequest<T = any>(
    serviceId: string,
    options: RequestOptions
  ): Promise<APIResponse<T>> {
    const client = this.getClient(serviceId);
    return client.request<T>(options);
  }

  /**
   * Execute a GraphQL request on a specific service
   */
  async executeGraphQLRequest<T = any>(
    serviceId: string,
    options: GraphQLRequestOptions
  ): Promise<APIResponse<T>> {
    const client = this.getGraphQLClient(serviceId);
    return client.query<T>(options);
  }

  /**
   * Check if a REST service is available
   */
  hasService(serviceId: string): boolean {
    const service = this.registry.services[serviceId];
    return service !== undefined && service.enabled && service.type === 'rest';
  }

  /**
   * Check if a GraphQL service is available
   */
  hasGraphQLService(serviceId: string): boolean {
    const service = this.registry.services[serviceId];
    return service !== undefined && service.enabled && service.type === 'graphql';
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
   * Get all available GraphQL service IDs
   */
  getAvailableGraphQLServices(): string[] {
    return Object.entries(this.registry.services)
      .filter(([_, config]) => config.enabled && config.type === 'graphql')
      .map(([id]) => id);
  }

  /**
   * Get all available service IDs (both REST and GraphQL)
   */
  listServices(): string[] {
    return Object.entries(this.registry.services)
      .filter(([_, config]) => config.enabled)
      .map(([id]) => id);
  }

  /**
   * Get all service IDs including disabled ones
   */
  listAllServices(): string[] {
    return Object.keys(this.registry.services);
  }

  /**
   * Get service configuration
   */
  getServiceConfig(serviceId: string): ServiceConfig | undefined {
    return this.registry.services[serviceId];
  }

  /**
   * Close a specific REST client
   */
  closeClient(serviceId: string): void {
    this.restClients.delete(serviceId);
  }

  /**
   * Close a specific GraphQL client
   */
  closeGraphQLClient(serviceId: string): void {
    this.graphqlClients.delete(serviceId);
  }

  /**
   * Close all clients
   */
  closeAll(): void {
    this.restClients.clear();
    this.graphqlClients.clear();
  }

  /**
   * Get client statistics
   */
  getStats(): {
    totalServices: number;
    enabledServices: number;
    restServices: number;
    graphqlServices: number;
    activeRESTClients: number;
    activeGraphQLClients: number;
  } {
    const allServices = Object.values(this.registry.services);
    const enabledServices = allServices.filter((s) => s.enabled);
    const restServices = enabledServices.filter((s) => s.type === 'rest');
    const graphqlServices = enabledServices.filter((s) => s.type === 'graphql');

    return {
      totalServices: allServices.length,
      enabledServices: enabledServices.length,
      restServices: restServices.length,
      graphqlServices: graphqlServices.length,
      activeRESTClients: this.restClients.size,
      activeGraphQLClients: this.graphqlClients.size,
    };
  }

  /**
   * Get the authentication manager
   */
  getAuthManager(): AuthManager {
    return this.authManager;
  }
}
