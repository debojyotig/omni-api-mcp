import { GraphQLClient as GQLClient, ClientError } from 'graphql-request';
import type {
  APIResponse,
  APIError,
  ClientConfig,
  RetryConfig,
  RequestInterceptor,
  ResponseInterceptor,
  ErrorInterceptor,
  RequestContext,
} from '../types/client.js';
import { apiLogger } from './logger.js';

/**
 * GraphQL-specific request options
 */
export interface GraphQLRequestOptions {
  query: string;
  variables?: Record<string, any>;
  operationName?: string;
  retries?: number;
}

/**
 * Default retry configuration for GraphQL requests
 */
const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxRetries: 3,
  initialDelay: 1000, // 1 second
  maxDelay: 30000, // 30 seconds
  backoffFactor: 2, // Exponential backoff
  retryableStatuses: [408, 429, 500, 502, 503, 504],
  retryableErrors: ['ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'ECONNREFUSED'],
};

/**
 * GraphQLClient - GraphQL client with retry logic, error handling, and interceptors
 */
export class GraphQLClient {
  private client: GQLClient;
  private config: ClientConfig;
  private retryConfig: RetryConfig;
  private requestInterceptors: RequestInterceptor[] = [];
  private responseInterceptors: ResponseInterceptor[] = [];
  private errorInterceptors: ErrorInterceptor[] = [];

  constructor(config: ClientConfig, retryConfig?: Partial<RetryConfig>) {
    this.config = config;
    this.retryConfig = { ...DEFAULT_RETRY_CONFIG, ...retryConfig };

    // Create GraphQL client instance
    this.client = new GQLClient(config.baseUrl, {
      headers: config.headers || {},
    });
  }

  /**
   * Execute a GraphQL query with retry logic
   */
  async query<T = any>(options: GraphQLRequestOptions): Promise<APIResponse<T>> {
    const startTime = Date.now();
    let lastError: Error | undefined;
    const maxRetries = options.retries ?? this.config.retries;

    // Log GraphQL query start
    apiLogger.debug({
      type: 'graphql',
      operation: options.operationName || 'query',
      baseUrl: this.config.baseUrl,
    }, 'GraphQL query started');

    for (let attempt = 1; attempt <= maxRetries + 1; attempt++) {
      try {
        const response = await this.executeQuery<T>(options, attempt, startTime);

        // Log successful query
        apiLogger.info({
          type: 'graphql',
          operation: options.operationName || 'query',
          baseUrl: this.config.baseUrl,
          status: response.status,
          duration: response.metadata.duration,
          success: true,
        }, 'GraphQL query completed');

        return response;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        // Check if we should retry
        const shouldRetry = this.shouldRetry(error, attempt, maxRetries + 1);

        if (!shouldRetry) {
          // Log failed query
          apiLogger.error({
            type: 'graphql',
            operation: options.operationName || 'query',
            baseUrl: this.config.baseUrl,
            duration: Date.now() - startTime,
            error: {
              message: lastError.message,
              code: (lastError as any)?.code,
            },
            success: false,
          }, 'GraphQL query failed');

          // Return error response
          return this.createErrorResponse<T>(lastError, attempt, startTime);
        }

        // Log retry attempt
        apiLogger.debug({
          type: 'graphql',
          operation: options.operationName || 'query',
          attempt,
          maxRetries,
        }, 'Retrying GraphQL query');

        // Wait before retrying (exponential backoff)
        if (attempt <= maxRetries) {
          await this.delay(this.calculateRetryDelay(attempt));
        }
      }
    }

    // This should never be reached, but TypeScript needs it
    return this.createErrorResponse<T>(lastError!, maxRetries + 1, startTime);
  }

  /**
   * Execute a GraphQL mutation with retry logic
   */
  async mutate<T = any>(options: GraphQLRequestOptions): Promise<APIResponse<T>> {
    // Mutations use the same logic as queries
    return this.query<T>(options);
  }

  /**
   * Introspect GraphQL schema
   */
  async introspect(): Promise<APIResponse<any>> {
    const introspectionQuery = `
      query IntrospectionQuery {
        __schema {
          queryType { name }
          mutationType { name }
          subscriptionType { name }
          types {
            ...FullType
          }
          directives {
            name
            description
            locations
            args {
              ...InputValue
            }
          }
        }
      }

      fragment FullType on __Type {
        kind
        name
        description
        fields(includeDeprecated: true) {
          name
          description
          args {
            ...InputValue
          }
          type {
            ...TypeRef
          }
          isDeprecated
          deprecationReason
        }
        inputFields {
          ...InputValue
        }
        interfaces {
          ...TypeRef
        }
        enumValues(includeDeprecated: true) {
          name
          description
          isDeprecated
          deprecationReason
        }
        possibleTypes {
          ...TypeRef
        }
      }

      fragment InputValue on __InputValue {
        name
        description
        type { ...TypeRef }
        defaultValue
      }

      fragment TypeRef on __Type {
        kind
        name
        ofType {
          kind
          name
          ofType {
            kind
            name
            ofType {
              kind
              name
              ofType {
                kind
                name
                ofType {
                  kind
                  name
                  ofType {
                    kind
                    name
                    ofType {
                      kind
                      name
                    }
                  }
                }
              }
            }
          }
        }
      }
    `;

    return this.query({ query: introspectionQuery });
  }

  /**
   * Execute a single query attempt
   */
  private async executeQuery<T>(
    options: GraphQLRequestOptions,
    attempt: number,
    startTime: number
  ): Promise<APIResponse<T>> {
    // Run request interceptors
    const requestContext: RequestContext = {
      serviceId: this.config.baseUrl,
      startTime,
      attempt,
      config: {
        url: this.config.baseUrl,
        method: 'POST' as const,
        data: {
          query: options.query,
          variables: options.variables,
          operationName: options.operationName,
        },
        headers: {},
      } as any,
    };

    let context = requestContext;
    for (const interceptor of this.requestInterceptors) {
      context = await interceptor(context) as RequestContext;
    }

    // Execute the GraphQL request
    const headers = (context.config.headers as Record<string, string>) || {};
    const data = await this.client.request<T>(
      options.query,
      options.variables,
      headers
    );

    // Run response interceptors
    const responseContext = {
      ...context,
      endTime: Date.now(),
      duration: Date.now() - startTime,
      response: {
        status: 200,
        statusText: 'OK',
        data,
        headers: {},
        config: context.config,
      } as any,
    };

    let finalContext = responseContext;
    for (const interceptor of this.responseInterceptors) {
      finalContext = (await interceptor(finalContext)) as any;
    }

    // Return normalized response
    return this.normalizeResponse<T>(data, attempt, startTime);
  }

  /**
   * Normalize successful response
   */
  private normalizeResponse<T>(data: T, attempts: number, startTime: number): APIResponse<T> {
    return {
      success: true,
      status: 200,
      statusText: 'OK',
      headers: {},
      data,
      metadata: {
        duration: Date.now() - startTime,
        attempts,
        timestamp: new Date().toISOString(),
      },
    };
  }

  /**
   * Create error response from exception
   */
  private createErrorResponse<T>(
    error: Error,
    attempts: number,
    startTime: number
  ): APIResponse<T> {
    const apiError = this.normalizeError(error);

    return {
      success: false,
      status: apiError.statusCode || 0,
      statusText: apiError.message,
      headers: {},
      error: apiError,
      metadata: {
        duration: Date.now() - startTime,
        attempts,
        timestamp: new Date().toISOString(),
      },
    };
  }

  /**
   * Normalize error to APIError format
   */
  private normalizeError(error: Error): APIError {
    // Check if it's a GraphQL ClientError
    if (error instanceof ClientError) {
      const gqlError = error as ClientError;

      return {
        code: 'GRAPHQL_ERROR',
        message: gqlError.message,
        details: {
          errors: gqlError.response.errors,
          data: gqlError.response.data,
        },
        statusCode: gqlError.response.status,
        isRetryable: this.isRetryableError(error),
      };
    }

    // Network or other errors
    return {
      code: 'UNKNOWN_ERROR',
      message: error.message,
      details: error,
      isRetryable: this.isRetryableNetworkError(error),
    };
  }

  /**
   * Determine if an error should trigger a retry
   */
  private shouldRetry(error: unknown, attempt: number, maxAttempts: number): boolean {
    // Don't retry if we've exhausted attempts
    if (attempt >= maxAttempts) {
      return false;
    }

    return this.isRetryableError(error);
  }

  /**
   * Check if error is retryable
   */
  private isRetryableError(error: unknown): boolean {
    // ClientError from graphql-request
    if (error instanceof ClientError) {
      const status = error.response.status;
      if (status) {
        return this.retryConfig.retryableStatuses.includes(status);
      }
    }

    // Check for network errors
    return this.isRetryableNetworkError(error);
  }

  /**
   * Check if error is a retryable network error
   */
  private isRetryableNetworkError(error: unknown): boolean {
    if (error instanceof Error) {
      const message = error.message.toUpperCase();
      return this.retryConfig.retryableErrors.some((code) =>
        message.includes(code)
      );
    }
    return false;
  }

  /**
   * Calculate retry delay with exponential backoff
   */
  private calculateRetryDelay(attempt: number): number {
    const delay = this.retryConfig.initialDelay * Math.pow(this.retryConfig.backoffFactor, attempt - 1);
    return Math.min(delay, this.retryConfig.maxDelay);
  }

  /**
   * Delay for specified milliseconds
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Add request interceptor
   */
  addRequestInterceptor(interceptor: RequestInterceptor): void {
    this.requestInterceptors.push(interceptor);
  }

  /**
   * Add response interceptor
   */
  addResponseInterceptor(interceptor: ResponseInterceptor): void {
    this.responseInterceptors.push(interceptor);
  }

  /**
   * Add error interceptor
   */
  addErrorInterceptor(interceptor: ErrorInterceptor): void {
    this.errorInterceptors.push(interceptor);
  }

  /**
   * Get client configuration
   */
  getConfig(): ClientConfig {
    return { ...this.config };
  }

  /**
   * Get retry configuration
   */
  getRetryConfig(): RetryConfig {
    return { ...this.retryConfig };
  }

  /**
   * Update request headers (useful for auth tokens)
   */
  setHeaders(headers: Record<string, string>): void {
    this.client.setHeaders(headers);
  }
}
