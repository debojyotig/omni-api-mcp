/**
 * Streaming types for progressive results
 * Supports incremental updates for long-running operations
 */

/**
 * Stream event types
 */
export enum StreamEventType {
  STARTED = 'started',
  PROGRESS = 'progress',
  PARTIAL = 'partial',
  COMPLETED = 'completed',
  ERROR = 'error',
}

/**
 * Base stream event
 */
export interface BaseStreamEvent {
  type: StreamEventType;
  timestamp: string;
  traceId?: string;
}

/**
 * Started event - indicates operation has begun
 */
export interface StartedEvent extends BaseStreamEvent {
  type: StreamEventType.STARTED;
  totalSteps?: number;
  estimatedDuration?: number; // in milliseconds
  operation: string;
}

/**
 * Progress event - indicates progress update
 */
export interface ProgressEvent extends BaseStreamEvent {
  type: StreamEventType.PROGRESS;
  currentStep: number;
  totalSteps: number;
  message: string;
  percentComplete?: number;
}

/**
 * Partial result event - provides intermediate results
 */
export interface PartialResultEvent<T = any> extends BaseStreamEvent {
  type: StreamEventType.PARTIAL;
  data: T;
  message?: string;
}

/**
 * Completed event - indicates operation finished
 */
export interface CompletedEvent<T = any> extends BaseStreamEvent {
  type: StreamEventType.COMPLETED;
  result: T;
  duration: number; // in milliseconds
  summary?: string;
}

/**
 * Error event - indicates operation failed
 */
export interface ErrorEvent extends BaseStreamEvent {
  type: StreamEventType.ERROR;
  error: {
    message: string;
    code?: string;
    details?: any;
  };
}

/**
 * Union type of all stream events
 */
export type StreamEvent<T = any> =
  | StartedEvent
  | ProgressEvent
  | PartialResultEvent<T>
  | CompletedEvent<T>
  | ErrorEvent;

/**
 * Progressive result container
 * Includes both final result and streaming events
 */
export interface ProgressiveResult<T = any> {
  success: boolean;
  result?: T;
  events?: StreamEvent[];
  progress?: {
    completed: number;
    total: number;
    percentComplete: number;
  };
  error?: {
    message: string;
    code?: string;
    details?: any;
  };
}

/**
 * Stream configuration
 */
export interface StreamConfig {
  enabled: boolean;
  includeProgress?: boolean;
  includePartialResults?: boolean;
  progressInterval?: number; // Update interval in milliseconds
}

/**
 * Streaming context for operations
 */
export interface StreamingContext {
  streamId: string;
  startTime: number;
  events: StreamEvent[];
  config: StreamConfig;
}

/**
 * Helper to create streaming events
 */
export class StreamEventBuilder {
  private traceId?: string;

  constructor(traceId?: string) {
    this.traceId = traceId;
  }

  started(operation: string, totalSteps?: number): StartedEvent {
    return {
      type: StreamEventType.STARTED,
      timestamp: new Date().toISOString(),
      traceId: this.traceId,
      operation,
      totalSteps,
    };
  }

  progress(currentStep: number, totalSteps: number, message: string): ProgressEvent {
    return {
      type: StreamEventType.PROGRESS,
      timestamp: new Date().toISOString(),
      traceId: this.traceId,
      currentStep,
      totalSteps,
      message,
      percentComplete: Math.round((currentStep / totalSteps) * 100),
    };
  }

  partial<T>(data: T, message?: string): PartialResultEvent<T> {
    return {
      type: StreamEventType.PARTIAL,
      timestamp: new Date().toISOString(),
      traceId: this.traceId,
      data,
      message,
    };
  }

  completed<T>(result: T, duration: number, summary?: string): CompletedEvent<T> {
    return {
      type: StreamEventType.COMPLETED,
      timestamp: new Date().toISOString(),
      traceId: this.traceId,
      result,
      duration,
      summary,
    };
  }

  error(error: Error | string, code?: string): ErrorEvent {
    return {
      type: StreamEventType.ERROR,
      timestamp: new Date().toISOString(),
      traceId: this.traceId,
      error: {
        message: error instanceof Error ? error.message : error,
        code,
        details: error instanceof Error ? error.stack : undefined,
      },
    };
  }
}
