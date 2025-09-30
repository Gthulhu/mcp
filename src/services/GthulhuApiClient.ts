/**
 * Gthulhu API Client
 * 
 * HTTP client for communicating with the Gthulhu scheduler API server.
 * Handles authentication, request validation, error handling, and retry logic.
 */

import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse, AxiosError } from 'axios';
import { 
  CreateStrategyRequest, 
  CreateStrategyResponse,
  SchedulingStrategy,
  CreateStrategyRequestSchema,
  CreateStrategyResponseSchema,
  ListStrategiesResponseSchema,
  // For strict validation of individual items
  SchedulingStrategySchema,
  GoSchedulingStrategiesResponseSchema
} from '../models/SchedulingStrategy';

export interface GthulhuApiConfig {
  /** Base URL of the Gthulhu API server */
  baseUrl: string;
  /** Authentication token for API access (static) */
  apiToken?: string;
  /** Optional async token provider that returns a fresh token */
  tokenProvider?: { getToken(): Promise<string> };
  /** Request timeout in milliseconds (default: 5000) */
  timeout?: number;
  /** Maximum number of retry attempts (default: 3) */
  maxRetries?: number;
  /** Retry delay in milliseconds (default: 1000) */
  retryDelay?: number;
  /** Enable request/response logging (default: false) */
  enableLogging?: boolean;
}

export interface ApiMetrics {
  /** Total number of requests made */
  totalRequests: number;
  /** Number of successful requests */
  successfulRequests: number;
  /** Number of failed requests */
  failedRequests: number;
  /** Number of retried requests */
  retriedRequests: number;
  /** Average response time in milliseconds */
  averageResponseTime: number;
  /** Last request timestamp */
  lastRequestTime?: Date;
}

export class GthulhuApiError extends Error {
  constructor(
    message: string,
    public readonly statusCode?: number,
    public readonly responseData?: any,
    public readonly originalError?: Error
  ) {
    super(message);
    this.name = 'GthulhuApiError';
  }
}

type InternalApiConfig = {
  baseUrl: string;
  apiToken?: string;
  tokenProvider?: { getToken(): Promise<string> };
  timeout: number;
  maxRetries: number;
  retryDelay: number;
  enableLogging: boolean;
};

export class GthulhuApiClient {
  private readonly httpClient: AxiosInstance;
  private readonly config: InternalApiConfig;
  private readonly metrics: ApiMetrics;
  private circuitBreakerState: 'closed' | 'open' | 'half-open' = 'closed';
  private circuitBreakerFailures = 0;
  private circuitBreakerLastFailure?: Date;
  private readonly circuitBreakerThreshold = 5;
  private readonly circuitBreakerTimeout = 30000; // 30 seconds

  constructor(config: GthulhuApiConfig) {
    this.config = {
      timeout: 5000,
      maxRetries: 3,
      retryDelay: 1000,
      enableLogging: false,
      ...config
    };

    this.metrics = {
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      retriedRequests: 0,
      averageResponseTime: 0
    };

    this.httpClient = axios.create({
      baseURL: this.config.baseUrl,
      timeout: this.config.timeout,
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'User-Agent': 'GthulhuMCP/1.0.0'
      }
    });

    this.setupInterceptors();
  }

  /**
   * List existing scheduling strategies via Gthulhu API (GET)
   * @returns Promise resolving to array of existing strategies
   */
  public async listStrategies(): Promise<SchedulingStrategy[]> {
    const response = await this.makeRequest<any>('GET', '/api/v1/scheduling/strategies');

    const data = response.data;
    // Normalize various possible response shapes
    let arrayLike: unknown[] = [];
    if (Array.isArray(data)) {
      arrayLike = data;
    } else if (data && Array.isArray((data as any).strategies)) {
      arrayLike = (data as any).strategies;
    } else if (data && Array.isArray((data as any).scheduling)) {
      // Go API shape
      arrayLike = (data as any).scheduling;
    }

    const valid: SchedulingStrategy[] = [];
    for (const item of arrayLike) {
      // Accept both internal and Go shapes
      let parsed = SchedulingStrategySchema.safeParse(item);
      if (parsed.success) {
        valid.push(parsed.data);
        continue;
      }
      // Try to convert from Go shape to internal
      try {
        const internal = this.fromGoStrategy(item);
        const r2 = SchedulingStrategySchema.safeParse(internal);
        if (r2.success) valid.push(r2.data);
      } catch (_) {
        // ignore malformed entries
      }
    }
    return valid;
  }

  /**
   * Create scheduling strategies via Gthulhu API
   * @param strategies - Array of scheduling strategies to create
   * @returns Promise resolving to API response
   */
  public async createStrategies(strategies: SchedulingStrategy[]): Promise<CreateStrategyResponse> {
    // Transform to Go API request shape
    const goRequest = { strategies: strategies.map(s => this.toGoStrategy(s)) };
    
    // We skip strict validation against internal zod since payload is Go-shaped now

    const response = await this.makeRequest<CreateStrategyResponse>(
      'POST',
      '/api/v1/scheduling/strategies',
      goRequest
    );

    // Validate against Go response schema first, but tolerate original shape
    const goValidation = GoSchedulingStrategiesResponseSchema.safeParse(response.data);
    if (!goValidation.success) {
      const responseValidation = CreateStrategyResponseSchema.safeParse(response.data);
      if (!responseValidation.success) {
        throw new GthulhuApiError(
          `Invalid response format: ${responseValidation.error.issues.map((i: any) => i.message).join(', ')}`,
          response.status,
          response.data
        );
      }
    }

    return response.data;
  }

  /**
   * Perform health check against Gthulhu API
   * @returns Promise resolving to health status
   */
  public async healthCheck(): Promise<{ healthy: boolean; timestamp: string }> {
    try {
      const response = await this.makeRequest<{ status: string; timestamp: string }>(
        'GET',
        '/health'
      );

      return {
        healthy: response.data.status === 'ok',
        timestamp: response.data.timestamp
      };
    } catch (error) {
      return {
        healthy: false,
        timestamp: new Date().toISOString()
      };
    }
  }

  /**
   * Get current API metrics
   * @returns Current metrics object
   */
  public getMetrics(): ApiMetrics {
    return { ...this.metrics };
  }

  /**
   * Reset API metrics
   */
  public resetMetrics(): void {
    this.metrics.totalRequests = 0;
    this.metrics.successfulRequests = 0;
    this.metrics.failedRequests = 0;
    this.metrics.retriedRequests = 0;
    this.metrics.averageResponseTime = 0;
    this.metrics.lastRequestTime = undefined;
  }

  /**
   * Update API configuration
   * @param newConfig - New configuration options
   */
  public updateConfig(newConfig: Partial<GthulhuApiConfig>): void {
    Object.assign(this.config, newConfig);
    
    // Update axios instance with new config
    if (newConfig.baseUrl) {
      this.httpClient.defaults.baseURL = newConfig.baseUrl;
    }
    if (newConfig.apiToken) {
      this.httpClient.defaults.headers['Authorization'] = `Bearer ${newConfig.apiToken}`;
    }
    if (newConfig.timeout) {
      this.httpClient.defaults.timeout = newConfig.timeout;
    }
  }

  /**
   * Make HTTP request with retry logic and circuit breaker
   */
  private async makeRequest<T>(
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    path: string,
    data?: any
  ): Promise<AxiosResponse<T>> {
    // Check circuit breaker
    if (this.circuitBreakerState === 'open') {
      if (this.shouldResetCircuitBreaker()) {
        this.circuitBreakerState = 'half-open';
      } else {
        throw new GthulhuApiError('Circuit breaker is open - API unavailable');
      }
    }

    const startTime = Date.now();
    let lastError: Error | undefined;
    
    for (let attempt = 0; attempt <= this.config.maxRetries; attempt++) {
      try {
        this.metrics.totalRequests++;
        this.metrics.lastRequestTime = new Date();

        if (this.config.enableLogging) {
          console.log(`[GthulhuAPI] ${method} ${path}${attempt > 0 ? ` (retry ${attempt})` : ''}`);
        }

        // Use verb-specific methods so tests can mock get/post easily
        let response: AxiosResponse<T>;
        if (method === 'GET') {
          response = await this.httpClient.get(path) as AxiosResponse<T>;
        } else if (method === 'POST') {
          response = await this.httpClient.post(path, data) as AxiosResponse<T>;
        } else {
          response = await this.httpClient.request<T>({ method, url: path, data });
        }

        // Update metrics on success
        const responseTime = Date.now() - startTime;
        this.updateResponseTimeMetrics(responseTime);
        this.metrics.successfulRequests++;

        if (attempt > 0) {
          this.metrics.retriedRequests++;
        }

        // Reset circuit breaker on success
        this.circuitBreakerFailures = 0;
        this.circuitBreakerState = 'closed';

        if (this.config.enableLogging) {
          console.log(`[GthulhuAPI] Success: ${response.status} ${response.statusText}`);
        }

        return response;

      } catch (error) {
        lastError = error as Error;
        const axiosError = error as AxiosError;

        if (this.config.enableLogging) {
          console.error(`[GthulhuAPI] Error on attempt ${attempt + 1}:`, axiosError.message);
        }

        // Don't retry for certain error types
        if (axiosError.response?.status && !this.shouldRetry(axiosError.response.status)) {
          break;
        }

        // Don't retry on last attempt
        if (attempt === this.config.maxRetries) {
          break;
        }

        // Wait before retry
        await this.delay(this.config.retryDelay * Math.pow(2, attempt)); // Exponential backoff
      }
    }

    // Handle final failure
    this.metrics.failedRequests++;
    this.handleCircuitBreakerFailure();

    const axiosError = lastError as AxiosError;
    if (axiosError?.response) {
      throw new GthulhuApiError(
        `API request failed: ${axiosError.response.status} ${axiosError.response.statusText}`,
        axiosError.response.status,
        axiosError.response.data,
        axiosError
      );
    } else if (axiosError?.code === 'ECONNREFUSED') {
      throw new GthulhuApiError(
        'Connection refused - Gthulhu API server unavailable (ECONNREFUSED)',
        undefined,
        undefined,
        axiosError
      );
    } else if (axiosError?.code === 'ECONNABORTED') {
      throw new GthulhuApiError(
        `Request timeout after ${this.config.timeout}ms`,
        undefined,
        undefined,
        axiosError
      );
    } else {
      throw new GthulhuApiError(
        `Network error: ${lastError?.message || 'Unknown error'}`,
        undefined,
        undefined,
        lastError
      );
    }
  }

  /**
   * Setup axios interceptors for logging and error handling
   */
  private setupInterceptors(): void {
    // Request interceptor
    this.httpClient.interceptors.request.use(
      async (config) => {
        if (this.config.enableLogging) {
          console.log(`[GthulhuAPI] Request: ${config.method?.toUpperCase()} ${config.url}`);
        }
        // Inject Authorization header from token provider or static token
        if (this.config.tokenProvider) {
          try {
            const token = await this.config.tokenProvider.getToken();
            (config.headers as any)['Authorization'] = `Bearer ${token}`;
          } catch (e) {
            if (this.config.enableLogging) {
              console.error('[GthulhuAPI] Failed to get token from provider:', (e as Error).message);
            }
          }
        } else if (this.config.apiToken) {
          (config.headers as any)['Authorization'] = `Bearer ${this.config.apiToken}`;
        }
        return config;
      },
      (error) => {
        if (this.config.enableLogging) {
          console.error('[GthulhuAPI] Request interceptor error:', error);
        }
        return Promise.reject(error);
      }
    );

    // Response interceptor
    this.httpClient.interceptors.response.use(
      (response) => {
        if (this.config.enableLogging) {
          console.log(`[GthulhuAPI] Response: ${response.status} ${response.statusText}`);
        }
        return response;
      },
      (error) => {
        if (this.config.enableLogging) {
          console.error('[GthulhuAPI] Response interceptor error:', error.message);
        }
        return Promise.reject(error);
      }
    );
  }

  /**
   * Determine if request should be retried based on status code
   */
  private shouldRetry(statusCode: number): boolean {
    // Retry on server errors and rate limiting
    return statusCode >= 500 || statusCode === 429;
  }

  /**
   * Handle circuit breaker failure
   */
  private handleCircuitBreakerFailure(): void {
    this.circuitBreakerFailures++;
    this.circuitBreakerLastFailure = new Date();

    if (this.circuitBreakerFailures >= this.circuitBreakerThreshold) {
      this.circuitBreakerState = 'open';
      if (this.config.enableLogging) {
        console.warn('[GthulhuAPI] Circuit breaker opened due to consecutive failures');
      }
    }
  }

  /**
   * Check if circuit breaker should be reset
   */
  private shouldResetCircuitBreaker(): boolean {
    if (!this.circuitBreakerLastFailure) {
      return false;
    }

    const timeSinceLastFailure = Date.now() - this.circuitBreakerLastFailure.getTime();
    return timeSinceLastFailure >= this.circuitBreakerTimeout;
  }

  /**
   * Update response time metrics
   */
  private updateResponseTimeMetrics(responseTime: number): void {
    const totalResponses = this.metrics.successfulRequests + this.metrics.failedRequests;
    if (totalResponses === 0) {
      this.metrics.averageResponseTime = responseTime;
    } else {
      this.metrics.averageResponseTime = 
        (this.metrics.averageResponseTime * (totalResponses - 1) + responseTime) / totalResponses;
    }
  }

  /**
   * Delay execution for specified milliseconds
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Convert internal strategy shape to Go API strategy payload
   */
  private toGoStrategy(s: SchedulingStrategy): any {
    // priority -> Priority (bool)
    // time_slice_us (microseconds) -> execution_time (nanoseconds)
    // selector map -> selectors: [{key,value}]
    // command_regex passthrough
    const Priority = s.strategy_type === 'priority' || s.strategy_type === 'priority_time_slice';
    const ExecutionTime = s.strategy_type === 'time_slice' || s.strategy_type === 'priority_time_slice'
      ? Math.max(0, Math.trunc((s.time_slice_us || 0) * 1000)) // us -> ns
      : 0;
    const Selectors = Object.entries(s.selector || {}).map(([key, value]) => ({ key, value }));
    const payload: any = {
      priority: Priority,
      execution_time: ExecutionTime,
      selectors: Selectors.length > 0 ? Selectors : undefined,
    };
    if ((s as any).command_regex) payload.command_regex = (s as any).command_regex;
    return payload;
  }

  /**
   * Convert Go API strategy shape to internal shape (best effort)
   */
  private fromGoStrategy(item: any): SchedulingStrategy {
    // Determine type from fields
    const priority = !!item.priority;
    const hasTime = typeof item.execution_time === 'number' && item.execution_time > 0;
    let strategy_type: SchedulingStrategy['strategy_type'] = 'priority';
    if (priority && hasTime) strategy_type = 'priority_time_slice';
    else if (hasTime) strategy_type = 'time_slice';
    else strategy_type = 'priority';

    const selector: Record<string, string> = {};
    if (Array.isArray(item.selectors)) {
      for (const sel of item.selectors) {
        if (sel && sel.key && sel.value) selector[sel.key] = sel.value;
      }
    }
    const time_slice_us = hasTime ? Math.trunc(item.execution_time / 1000) : 0;
    const base: any = {
      name: 'imported',
      strategy_type,
      selector,
      time_slice_us,
      vruntime_boost: strategy_type === 'time_slice' ? 0 : 0,
      created_at: new Date().toISOString()
    };
    if (item.command_regex) base.command_regex = item.command_regex;
    return base as SchedulingStrategy;
  }
}