import axios, { AxiosInstance, AxiosError, AxiosResponse } from 'axios';
import type {
  RequestOptions,
  APIResponse,
  APIError,
  ClientConfig,
  RetryConfig,
  RequestInterceptor,
  ResponseInterceptor,
  ErrorInterceptor,
  ResponseContext,
} from '../types/client.js';
import { apiLogger } from './logger.js';

/**
 * Default retry configuration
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
 * RESTClient - HTTP client with retry logic, timeout handling, and error normalization
 */
export class RESTClient {
  private axiosInstance: AxiosInstance;
  private config: ClientConfig;
  private retryConfig: RetryConfig;
  private requestInterceptors: RequestInterceptor[] = [];
  private responseInterceptors: ResponseInterceptor[] = [];
  private errorInterceptors: ErrorInterceptor[] = [];

  constructor(config: ClientConfig, retryConfig?: Partial<RetryConfig>) {
    this.config = config;
    this.retryConfig = { ...DEFAULT_RETRY_CONFIG, ...retryConfig };

    // Create axios instance with base configuration
    this.axiosInstance = axios.create({
      baseURL: config.baseUrl,
      timeout: config.timeout,
      headers: config.headers || {},
    });

    // Set up axios interceptors
    this.setupAxiosInterceptors();
  }

  /**
   * Make an HTTP request with retry logic
   */
  async request<T = any>(options: RequestOptions): Promise<APIResponse<T>> {
    const startTime = Date.now();
    let lastError: Error | undefined;
    const maxRetries = options.retries ?? this.config.retries;

    // Log API call start
    apiLogger.debug({
      method: options.method,
      path: options.path,
      baseUrl: this.config.baseUrl,
    }, 'API request started');

    for (let attempt = 1; attempt <= maxRetries + 1; attempt++) {
      try {
        const response = await this.executeRequest<T>(options, attempt, startTime);

        // Log successful API call
        apiLogger.info({
          method: options.method,
          path: options.path,
          baseUrl: this.config.baseUrl,
          status: response.status,
          duration: response.metadata.duration,
          success: true,
        }, 'API request completed');

        return response;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        // Check if we should retry
        const shouldRetry = this.shouldRetry(error, attempt, maxRetries + 1);

        if (!shouldRetry) {
          // Log failed API call
          apiLogger.error({
            method: options.method,
            path: options.path,
            baseUrl: this.config.baseUrl,
            duration: Date.now() - startTime,
            error: {
              message: lastError.message,
              code: (lastError as any)?.code,
            },
            success: false,
          }, 'API request failed');

          // Return error response
          return this.createErrorResponse<T>(lastError, attempt, startTime);
        }

        // Log retry attempt
        apiLogger.debug({
          method: options.method,
          path: options.path,
          attempt,
          maxRetries,
        }, 'Retrying API request');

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
   * Execute a single request attempt
   */
  private async executeRequest<T>(
    options: RequestOptions,
    attempt: number,
    startTime: number
  ): Promise<APIResponse<T>> {
    const config = this.buildAxiosConfig(options);
    const requestContext = {
      serviceId: this.config.baseUrl,
      startTime,
      attempt,
      config,
    };

    // Run request interceptors
    let context = requestContext;
    for (const interceptor of this.requestInterceptors) {
      context = await interceptor(context);
    }

    // Make the request
    const response = await this.axiosInstance.request<T>(context.config);

    // Run response interceptors
    const responseContext = {
      ...context,
      endTime: Date.now(),
      duration: Date.now() - startTime,
      response,
    };

    let finalContext: ResponseContext = responseContext;
    for (const interceptor of this.responseInterceptors) {
      finalContext = (await interceptor(finalContext as any)) as ResponseContext;
    }

    // Return normalized response
    if (!finalContext.response) {
      throw new Error('Response is missing from context');
    }
    return this.normalizeResponse<T>(finalContext.response, attempt, startTime);
  }

  /**
   * Build axios request configuration from options
   */
  private buildAxiosConfig(options: RequestOptions): any {
    return {
      method: options.method,
      url: options.path,
      headers: options.headers,
      params: options.params,
      data: options.body,
      timeout: options.timeout || this.config.timeout,
    };
  }

  /**
   * Normalize successful response
   */
  private normalizeResponse<T>(
    response: AxiosResponse<T>,
    attempts: number,
    startTime: number
  ): APIResponse<T> {
    return {
      success: true,
      status: response.status,
      statusText: response.statusText,
      headers: response.headers as Record<string, string>,
      data: response.data,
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
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError;

      return {
        code: axiosError.code || 'UNKNOWN_ERROR',
        message: axiosError.message,
        details: axiosError.response?.data,
        statusCode: axiosError.response?.status,
        isRetryable: this.isRetryableError(error),
      };
    }

    return {
      code: 'UNKNOWN_ERROR',
      message: error.message,
      details: error,
      isRetryable: false,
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
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError;

      // Retry on specific status codes
      if (axiosError.response?.status) {
        return this.retryConfig.retryableStatuses.includes(axiosError.response.status);
      }

      // Retry on network errors
      if (axiosError.code) {
        return this.retryConfig.retryableErrors.includes(axiosError.code);
      }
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
   * Set up axios interceptors for logging and error handling
   */
  private setupAxiosInterceptors(): void {
    // Request interceptor
    this.axiosInstance.interceptors.request.use(
      (config) => config,
      (error) => Promise.reject(error)
    );

    // Response interceptor
    this.axiosInstance.interceptors.response.use(
      (response) => response,
      async (error) => {
        // Run error interceptors
        const context = {
          serviceId: this.config.baseUrl,
          startTime: Date.now(),
          attempt: 1,
          config: error.config,
          endTime: Date.now(),
          duration: 0,
          error: error as Error,
        };

        let finalContext: ResponseContext = context;
        for (const interceptor of this.errorInterceptors) {
          finalContext = (await interceptor(finalContext as any)) as ResponseContext;
        }

        return Promise.reject(finalContext.error || error);
      }
    );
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
}
