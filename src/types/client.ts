/**
 * Type definitions for REST client and API requests
 */

import type { AxiosRequestConfig, AxiosResponse } from 'axios';

/**
 * HTTP methods supported by the REST client
 */
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS';

/**
 * Request options for making API calls
 */
export interface RequestOptions {
  method: HttpMethod;
  path: string;
  headers?: Record<string, string>;
  params?: Record<string, any>;
  body?: any;
  timeout?: number;
  retries?: number;
}

/**
 * Normalized response from API calls
 */
export interface APIResponse<T = any> {
  success: boolean;
  status: number;
  statusText: string;
  headers: Record<string, string>;
  data?: T;
  error?: APIError;
  metadata: {
    duration: number;
    attempts: number;
    timestamp: string;
  };
}

/**
 * API error information
 */
export interface APIError {
  code: string;
  message: string;
  details?: any;
  statusCode?: number;
  isRetryable: boolean;
}

/**
 * Client configuration
 */
export interface ClientConfig {
  baseUrl: string;
  timeout: number;
  retries: number;
  retryDelay?: number;
  headers?: Record<string, string>;
}

/**
 * Retry configuration
 */
export interface RetryConfig {
  maxRetries: number;
  initialDelay: number;
  maxDelay: number;
  backoffFactor: number;
  retryableStatuses: number[];
  retryableErrors: string[];
}

/**
 * Request context for interceptors
 */
export interface RequestContext {
  serviceId: string;
  startTime: number;
  attempt: number;
  config: AxiosRequestConfig;
}

/**
 * Response context for interceptors
 */
export interface ResponseContext extends RequestContext {
  endTime: number;
  duration: number;
  response?: AxiosResponse;
  error?: Error;
}

/**
 * Interceptor function types
 */
export type RequestInterceptor = (context: RequestContext) => RequestContext | Promise<RequestContext>;
export type ResponseInterceptor = (context: ResponseContext) => ResponseContext | Promise<ResponseContext>;
export type ErrorInterceptor = (context: ResponseContext) => ResponseContext | Promise<ResponseContext>;
