# MCP Server Best Practices

This document outlines best practices for developing, deploying, and maintaining the Supply Chain API MCP Server, based on industry standards and MCP protocol guidelines (2025).

## Table of Contents

- [Design Principles](#design-principles)
- [Tool Design](#tool-design)
- [Architecture](#architecture)
- [Security](#security)
- [Performance](#performance)
- [Error Handling](#error-handling)
- [Testing](#testing)
- [Deployment](#deployment)
- [Monitoring](#monitoring)
- [Code Standards](#code-standards)

---

## Design Principles

### 1. Workflow-First Tool Design

**Principle**: Design tools that map to what users want to accomplish, not just API operations.

**❌ Don't:**
```typescript
// Bad: One tool per API endpoint
export const getOrderTool = { /* GET /orders/{id} */ };
export const getOrderItemsTool = { /* GET /orders/{id}/items */ };
export const getOrderPaymentTool = { /* GET /orders/{id}/payment */ };
```

**✅ Do:**
```typescript
// Good: High-level workflow-oriented tool
export const traceOrderTimelineTool = {
  // Internally calls multiple endpoints and correlates data
  // Returns unified timeline across all systems
};
```

**Rationale**: LLMs work better with tools that accomplish complete tasks rather than requiring them to orchestrate multiple low-level calls.

### 2. Single Responsibility Principle

**Principle**: Each MCP server should have one clear, well-defined purpose.

**✅ Good Example**:
```
supply-chain-api-mcp/     # Handles supply chain API interactions
payment-processor-mcp/    # Handles payment processing
notification-mcp/         # Handles notifications
```

**❌ Bad Example**:
```
everything-mcp/          # Tries to do everything
```

**Rationale**: Focused servers are easier to maintain, test, and scale.

### 3. Design for Horizontal Scaling

**Principle**: Assume multiple server instances will run concurrently.

**Implementation**:
- Use stateless design where possible
- Store shared state in Redis/database, not memory
- Use distributed locks for critical sections
- Support load balancing

```typescript
// Good: Stateless request handling
class RequestHandler {
  async handle(request: Request): Promise<Response> {
    // No instance state - can run on any server
    const context = this.buildContext(request);
    return this.process(context);
  }
}

// Bad: Instance state
class RequestHandler {
  private requestCount = 0; // Won't work across instances

  async handle(request: Request): Promise<Response> {
    this.requestCount++; // State local to this instance
  }
}
```

---

## Tool Design

### 1. Clear and Focused Toolsets

**Principle**: Group related functionality, avoid exposing every API endpoint as a separate tool.

**Best Practice**:
- Combine related operations into single tools
- Provide high-level abstractions
- Use MCP prompts for complex workflows

**Example**:
```typescript
// Good: One comprehensive correlation tool
{
  name: "correlate_member_data",
  description: "Fetch and correlate member data across all services",
  // Internally queries orders, catalog, members, loyalty services
}

// Bad: Separate tools for each service
{
  name: "get_member_from_orders",
  name: "get_member_from_catalog",
  name: "get_member_from_members",
  name: "get_member_from_loyalty"
}
```

### 2. Comprehensive Tool Descriptions

**Principle**: Help LLMs understand when and how to use tools.

**Structure**:
```typescript
{
  name: "tool_name",
  description: `
    WHAT: Brief description of what the tool does
    WHEN: When to use this tool
    RETURNS: What the tool returns
    EXAMPLE: Concrete usage example
  `,
  inputSchema: { /* Zod schema with descriptions */ }
}
```

**Example**:
```typescript
{
  name: "trace_order_timeline",
  description: `
    Reconstructs the complete timeline of an order across all systems.

    WHEN TO USE:
    - Investigating delayed or stuck orders
    - Finding where order processing failed
    - Understanding order history across systems

    WHAT IT DOES:
    - Queries order data from all relevant services
    - Sorts events chronologically
    - Identifies anomalies (gaps, conflicts, stuck states)
    - Highlights data inconsistencies

    RETURNS:
    - Complete timeline with timestamps
    - Current status in each system
    - List of identified issues
    - Recommendations for resolution

    EXAMPLE:
    {
      "orderId": "ORD-12345"
    }
  `,
  inputSchema: z.object({
    orderId: z.string().describe("Order ID to trace"),
    includeSystemLogs: z.boolean().optional()
      .describe("Include low-level system logs (default: false)")
  })
}
```

### 3. Domain-Aware Actions

**Principle**: Avoid pure CRUD; offer domain-specific operations.

**❌ Bad (CRUD-focused)**:
```typescript
{
  name: "update_order_status",
  description: "Update order status field in database"
}
```

**✅ Good (Domain-aware)**:
```typescript
{
  name: "mark_order_as_shipped",
  description: "Mark order as shipped and trigger fulfillment workflow"
  // Internally: updates status, sends notification, logs event, etc.
}
```

**Rationale**: Domain-aware tools are easier for LLMs to reason about and chain together.

### 4. Idempotent Tool Calls

**Principle**: Repeated calls with same inputs should produce same results without side effects.

**Implementation**:
```typescript
async function createOrder(params: CreateOrderParams): Promise<Order> {
  // Accept client-provided request ID
  const requestId = params.requestId || generateId();

  // Check if already processed
  const existing = await this.storage.getByRequestId(requestId);
  if (existing) {
    return existing; // Return existing, don't create duplicate
  }

  // Create order
  const order = await this.api.createOrder(params);

  // Store with request ID
  await this.storage.saveWithRequestId(requestId, order);

  return order;
}
```

### 5. Pagination for List Operations

**Principle**: Use cursor-based pagination for large result sets.

**Good Example**:
```typescript
{
  name: "list_orders",
  inputSchema: z.object({
    cursor: z.string().optional()
      .describe("Pagination cursor from previous response"),
    limit: z.number().default(50)
      .describe("Maximum results to return (default: 50)")
  }),
  // Returns: { items: Order[], nextCursor?: string }
}
```

---

## Architecture

### 1. Layered Architecture

**Structure**:
```
┌─────────────────────────────────┐
│       Tool Layer (MCP API)      │  ← Expose to LLM
├─────────────────────────────────┤
│       Business Logic Layer      │  ← Domain logic
├─────────────────────────────────┤
│       Service Layer             │  ← API clients
├─────────────────────────────────┤
│       Infrastructure Layer      │  ← Storage, caching
└─────────────────────────────────┘
```

**Benefits**:
- Clear separation of concerns
- Easy to test
- Flexible to change

### 2. Dependency Injection

**Principle**: Inject dependencies rather than hardcoding.

**Good Example**:
```typescript
class OrderService {
  constructor(
    private apiClient: APIClient,
    private cache: CacheManager,
    private logger: Logger
  ) {}

  async getOrder(id: string): Promise<Order> {
    // Use injected dependencies
    const cached = await this.cache.get(id);
    if (cached) return cached;

    const order = await this.apiClient.get(`/orders/${id}`);
    await this.cache.set(id, order);
    return order;
  }
}

// Easy to test with mocks
const service = new OrderService(mockClient, mockCache, mockLogger);
```

### 3. Error Boundaries

**Principle**: Isolate failures, prevent cascading errors.

**Implementation**:
```typescript
class ToolExecutor {
  async executeTool(toolName: string, params: any): Promise<Result> {
    try {
      // Tool-specific error boundary
      return await this.tools[toolName].execute(params);
    } catch (error) {
      // Log error
      this.logger.error(`Tool ${toolName} failed`, error);

      // Return structured error instead of throwing
      return {
        success: false,
        error: {
          message: error.message,
          code: error.code,
          recoverable: this.isRecoverable(error),
          suggestions: this.getSuggestions(error)
        }
      };
    }
  }
}
```

### 4. Circuit Breaker Pattern

**Principle**: Prevent cascading failures when services are down.

**Implementation**:
```typescript
class CircuitBreaker {
  private state: "CLOSED" | "OPEN" | "HALF_OPEN" = "CLOSED";
  private failures = 0;
  private lastFailure?: Date;

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    // If circuit is open, fail fast
    if (this.state === "OPEN") {
      if (!this.shouldAttemptReset()) {
        throw new Error("Circuit breaker is OPEN");
      }
      this.state = "HALF_OPEN";
    }

    try {
      const result = await operation();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  private onSuccess() {
    this.failures = 0;
    this.state = "CLOSED";
  }

  private onFailure() {
    this.failures++;
    this.lastFailure = new Date();

    if (this.failures >= this.threshold) {
      this.state = "OPEN";
      this.logger.warn(`Circuit breaker OPEN for ${this.service}`);
    }
  }

  private shouldAttemptReset(): boolean {
    if (!this.lastFailure) return false;

    const elapsed = Date.now() - this.lastFailure.getTime();
    return elapsed > this.timeout;
  }
}
```

**Configuration**:
```typescript
{
  circuitBreaker: {
    threshold: 5,        // Open after 5 failures
    timeout: 60000,      // Wait 60s before retry
    halfOpenRequests: 3  // Allow 3 requests in half-open state
  }
}
```

---

## Security

### 1. OAuth 2.1 for Authentication

**Principle**: Use OAuth 2.1 (mandatory for HTTP transport as of MCP 2025 spec).

**Implementation**:
```typescript
class OAuth2Provider implements AuthProvider {
  async getHeaders(config: AuthConfig): Promise<Headers> {
    const token = await this.getValidToken(config);

    return {
      'Authorization': `Bearer ${token}`
    };
  }

  private async getValidToken(config: AuthConfig): Promise<string> {
    // Check cache
    const cached = this.tokenCache.get(config.service);
    if (cached && !this.isExpired(cached)) {
      return cached.accessToken;
    }

    // Refresh token
    const token = await this.requestToken(config);
    this.tokenCache.set(config.service, token);
    return token.accessToken;
  }

  private async requestToken(config: AuthConfig): Promise<Token> {
    const response = await axios.post(config.tokenUrl, {
      grant_type: 'client_credentials',
      client_id: config.clientId,
      client_secret: config.clientSecret,
      scope: config.scope
    });

    return {
      accessToken: response.data.access_token,
      expiresAt: Date.now() + (response.data.expires_in * 1000)
    };
  }
}
```

**Best Practices**:
- Request minimum necessary scopes
- Trigger OAuth flow on first use, not at activation
- Cache tokens securely
- Implement automatic token refresh

### 2. Never Echo Secrets

**Principle**: Never return secrets in tool results.

**❌ Bad**:
```typescript
return {
  success: true,
  apiKey: config.apiKey,  // NEVER do this!
  data: result
};
```

**✅ Good**:
```typescript
return {
  success: true,
  data: result
  // No credentials in response
};
```

### 3. PII Protection

**Principle**: Redact PII in logs and responses.

**Implementation**:
```typescript
class PIIRedactor {
  private fieldsToRedact = ['email', 'phone', 'ssn', 'creditCard'];

  redact(data: any): any {
    if (typeof data !== 'object' || data === null) {
      return data;
    }

    if (Array.isArray(data)) {
      return data.map(item => this.redact(item));
    }

    const redacted: any = {};
    for (const [key, value] of Object.entries(data)) {
      if (this.fieldsToRedact.includes(key.toLowerCase())) {
        redacted[key] = '***REDACTED***';
      } else {
        redacted[key] = this.redact(value);
      }
    }
    return redacted;
  }
}

// Use in logging
logger.info('API response', this.piiRedactor.redact(response));
```

### 4. Environment-Based Configuration

**Principle**: Store secrets in environment variables, never in code.

**❌ Bad**:
```typescript
const apiKey = "sk_live_abc123";  // Hardcoded!
```

**✅ Good**:
```typescript
const apiKey = process.env.ORDERS_API_KEY;
if (!apiKey) {
  throw new Error('ORDERS_API_KEY environment variable not set');
}
```

**Validation**:
```typescript
class ConfigValidator {
  validateRequiredEnvVars(config: ServiceConfig): void {
    const required: string[] = [];

    if (config.auth.tokenEnvVar) {
      required.push(config.auth.tokenEnvVar);
    }

    for (const envVar of required) {
      if (!process.env[envVar]) {
        throw new Error(
          `Required environment variable ${envVar} not set for service ${config.name}`
        );
      }
    }
  }
}
```

---

## Performance

### 1. Request Batching

**Principle**: Batch multiple related requests when possible.

**Example**:
```typescript
// Good: Batch multiple queries into one GraphQL request
const batchedQuery = `
  query BatchedData($id: ID!) {
    member(id: $id) { ...memberFields }
    orders(memberId: $id) { ...orderFields }
    loyalty(memberId: $id) { ...loyaltyFields }
  }
`;

// vs. Bad: Three separate requests
const member = await query('query { member(id: $id) {...} }');
const orders = await query('query { orders(memberId: $id) {...} }');
const loyalty = await query('query { loyalty(memberId: $id) {...} }');
```

### 2. Parallel Execution

**Principle**: Execute independent requests concurrently.

**Good Example**:
```typescript
async function correlateMemberData(memberId: string): Promise<Correlation> {
  // Execute in parallel
  const [orders, catalog, members, loyalty] = await Promise.allSettled([
    this.ordersService.getMember(memberId),
    this.catalogService.getMember(memberId),
    this.membersService.getMember(memberId),
    this.loyaltyService.getMember(memberId)
  ]);

  return this.correlate([orders, catalog, members, loyalty]);
}
```

### 3. Smart Caching

**Principle**: Cache strategically based on data volatility.

**Cache Strategy**:
```typescript
const CACHE_STRATEGIES = {
  // Schemas change rarely
  schema: {
    ttl: 3600,        // 1 hour
    revalidate: true
  },

  // Product catalog semi-static
  product: {
    ttl: 900,         // 15 minutes
    revalidate: false
  },

  // Order status changes frequently
  orderStatus: {
    ttl: 30,          // 30 seconds
    revalidate: true
  },

  // Real-time inventory - don't cache
  inventory: {
    ttl: 0,
    revalidate: false
  }
};
```

**Implementation**:
```typescript
class CacheManager {
  async get<T>(key: string, fetcher: () => Promise<T>, options: CacheOptions): Promise<T> {
    const cached = await this.cache.get(key);

    if (cached && !this.isExpired(cached)) {
      // Return cached data
      if (options.revalidate) {
        // Async revalidation
        this.revalidateInBackground(key, fetcher, options);
      }
      return cached.data;
    }

    // Fetch fresh data
    const data = await fetcher();
    await this.cache.set(key, data, options.ttl);
    return data;
  }
}
```

### 4. Rate Limiting

**Principle**: Respect API rate limits.

**Implementation**:
```typescript
class RateLimiter {
  private tokens: number;
  private lastRefill: Date;

  constructor(
    private requestsPerSecond: number,
    private burst: number = requestsPerSecond * 2
  ) {
    this.tokens = burst;
    this.lastRefill = new Date();
  }

  async acquire(): Promise<void> {
    await this.refill();

    while (this.tokens < 1) {
      // Wait for next token
      await this.sleep(1000 / this.requestsPerSecond);
      await this.refill();
    }

    this.tokens--;
  }

  private async refill(): Promise<void> {
    const now = new Date();
    const elapsed = (now.getTime() - this.lastRefill.getTime()) / 1000;
    const tokensToAdd = elapsed * this.requestsPerSecond;

    this.tokens = Math.min(this.burst, this.tokens + tokensToAdd);
    this.lastRefill = now;
  }
}
```

---

## Error Handling

### 1. Agent-Aware Error Messages

**Principle**: Help the LLM decide what to do next.

**❌ Bad**:
```typescript
throw new Error("API call failed");
```

**✅ Good**:
```typescript
return {
  success: false,
  error: {
    message: "Order not found in orders service",
    code: "NOT_FOUND",
    recoverable: true,
    suggestions: [
      "Try searching in catalog service instead",
      "Check if order ID is correct",
      "Verify member has access to this order"
    ],
    nextSteps: [
      "call_graphql with catalog service",
      "validate_order_id format"
    ]
  }
};
```

### 2. Structured Error Responses

**Principle**: Use consistent error format across all tools.

**Standard Format**:
```typescript
interface ErrorResponse {
  success: false;
  error: {
    message: string;      // Human-readable message
    code: ErrorCode;      // Machine-readable code
    details?: any;        // Additional context
    recoverable: boolean; // Can this be recovered?
    suggestions: string[]; // What to try next
  };
}

enum ErrorCode {
  CONNECTION_ERROR = "CONNECTION_ERROR",
  TIMEOUT_ERROR = "TIMEOUT_ERROR",
  AUTH_ERROR = "AUTH_ERROR",
  NOT_FOUND = "NOT_FOUND",
  RATE_LIMITED = "RATE_LIMITED",
  INVALID_REQUEST = "INVALID_REQUEST",
  API_ERROR = "API_ERROR",
  INTERNAL_ERROR = "INTERNAL_ERROR"
}
```

### 3. Retry with Exponential Backoff

**Principle**: Retry transient errors with increasing delays.

**Implementation**:
```typescript
class SmartRetry {
  async execute<T>(
    operation: () => Promise<T>,
    options: RetryOptions = {}
  ): Promise<T> {
    const {
      maxAttempts = 3,
      baseDelay = 1000,
      maxDelay = 30000,
      retryableErrors = [408, 429, 500, 502, 503, 504]
    } = options;

    let lastError: Error;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error;

        // Don't retry client errors (4xx except specific ones)
        if (error.statusCode >= 400 && error.statusCode < 500) {
          if (!retryableErrors.includes(error.statusCode)) {
            throw error;
          }
        }

        // Last attempt - don't wait
        if (attempt === maxAttempts - 1) {
          break;
        }

        // Calculate backoff with jitter
        const backoff = Math.min(
          maxDelay,
          baseDelay * Math.pow(2, attempt) + Math.random() * 1000
        );

        this.logger.debug(`Retry attempt ${attempt + 1} after ${backoff}ms`);
        await this.sleep(backoff);
      }
    }

    throw lastError;
  }
}
```

---

## Testing

### 1. Comprehensive Unit Tests

**Coverage**:
- Each tool function
- Authentication providers
- Response processors
- Pattern matchers
- Error handlers

**Example**:
```typescript
describe('OrderService', () => {
  let service: OrderService;
  let mockClient: jest.Mocked<APIClient>;

  beforeEach(() => {
    mockClient = createMockClient();
    service = new OrderService(mockClient);
  });

  describe('getOrder', () => {
    it('should fetch order successfully', async () => {
      mockClient.get.mockResolvedValue({
        id: 'ORD-123',
        status: 'shipped'
      });

      const order = await service.getOrder('ORD-123');

      expect(order.id).toBe('ORD-123');
      expect(mockClient.get).toHaveBeenCalledWith('/orders/ORD-123');
    });

    it('should handle not found errors', async () => {
      mockClient.get.mockRejectedValue(new NotFoundError());

      const result = await service.getOrder('ORD-999');

      expect(result.success).toBe(false);
      expect(result.error.code).toBe('NOT_FOUND');
    });

    it('should retry on network errors', async () => {
      mockClient.get
        .mockRejectedValueOnce(new NetworkError())
        .mockResolvedValueOnce({ id: 'ORD-123' });

      const order = await service.getOrder('ORD-123');

      expect(order.id).toBe('ORD-123');
      expect(mockClient.get).toHaveBeenCalledTimes(2);
    });
  });
});
```

### 2. Integration Tests

**Test**:
- Tool execution end-to-end
- API client behavior
- Authentication flows
- Error recovery

**Example**:
```typescript
describe('call_rest_api tool', () => {
  let server: TestServer;

  beforeAll(async () => {
    server = await createTestServer();
  });

  afterAll(async () => {
    await server.stop();
  });

  it('should call REST API with auth', async () => {
    const result = await executeTool('call_rest_api', {
      service: 'test-service',
      method: 'GET',
      path: '/members/{id}',
      pathParams: { id: '123' }
    });

    expect(result.success).toBe(true);
    expect(result.data.id).toBe('123');
    expect(server.lastRequest.headers.authorization).toBeDefined();
  });
});
```

### 3. MCP Inspector

**Use MCP Inspector** to validate tool schemas:

```bash
npx @modelcontextprotocol/inspector node dist/index.js
```

Checks:
- Tool schema validity
- Input parameter types
- Missing descriptions
- Parameter mismatches

---

## Deployment

### 1. Container Best Practices

**Dockerfile**:
```dockerfile
FROM node:20-alpine AS builder

WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine

WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./

# Run as non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001
USER nodejs

CMD ["node", "dist/index.js"]
```

**Benefits**:
- Multi-stage build for smaller images
- Non-root user for security
- Only production dependencies in final image

### 2. Health Checks

**Implementation**:
```typescript
class HealthCheck {
  async check(): Promise<HealthStatus> {
    const checks = await Promise.allSettled([
      this.checkDatabase(),
      this.checkCache(),
      this.checkServices()
    ]);

    const allHealthy = checks.every(
      c => c.status === 'fulfilled' && c.value.healthy
    );

    return {
      status: allHealthy ? 'healthy' : 'degraded',
      checks: checks.map(c =>
        c.status === 'fulfilled' ? c.value : { healthy: false }
      ),
      timestamp: new Date().toISOString()
    };
  }

  private async checkServices(): Promise<CheckResult> {
    const services = Object.keys(this.serviceRegistry);
    const results = await Promise.allSettled(
      services.map(s => this.pingService(s))
    );

    const healthy = results.filter(r => r.status === 'fulfilled').length;

    return {
      name: 'services',
      healthy: healthy >= services.length * 0.7, // 70% threshold
      details: { total: services.length, healthy }
    };
  }
}
```

### 3. Logging Best Practices

**Structured Logging**:
```typescript
logger.info('API request completed', {
  service: 'orders',
  method: 'GET',
  path: '/orders/123',
  statusCode: 200,
  duration: 245,
  cached: false,
  userId: 'user-456',
  requestId: 'req-789'
});
```

**Log Levels**:
- **DEBUG**: Detailed execution (tool params, responses)
- **INFO**: Request/response summaries, business events
- **WARN**: Recoverable errors, retries, degraded state
- **ERROR**: Failures, exceptions, data loss

**Never Log**:
- Credentials, tokens, API keys
- PII (unless explicitly allowed and redacted)
- Full request/response bodies (use sampling)

### 4. Zero-Downtime Deployments

**Rolling Updates** with Kubernetes:
```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: mcp-server
spec:
  replicas: 3
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0  # Zero downtime
  template:
    spec:
      containers:
      - name: mcp-server
        image: mcp-server:v1.2.0
        readinessProbe:
          httpGet:
            path: /health
            port: 3000
          initialDelaySeconds: 10
          periodSeconds: 5
        livenessProbe:
          httpGet:
            path: /health
            port: 3000
          initialDelaySeconds: 30
          periodSeconds: 10
```

---

## Monitoring

### 1. Metrics Collection

**Key Metrics**:
```typescript
interface Metrics {
  // Request metrics
  requestCount: Counter;
  requestDuration: Histogram;
  requestErrors: Counter;

  // Service health
  serviceAvailability: Gauge;
  circuitBreakerState: Gauge;

  // Cache metrics
  cacheHitRate: Gauge;
  cacheSize: Gauge;

  // Pattern learning
  patternUsage: Counter;
  patternSuccessRate: Gauge;
}
```

**Implementation** (Prometheus-compatible):
```typescript
import { Counter, Histogram, Gauge, Registry } from 'prom-client';

class MetricsCollector {
  private registry = new Registry();

  private requestCounter = new Counter({
    name: 'mcp_requests_total',
    help: 'Total number of MCP requests',
    labelNames: ['tool', 'service', 'status'],
    registers: [this.registry]
  });

  private requestDuration = new Histogram({
    name: 'mcp_request_duration_seconds',
    help: 'Request duration in seconds',
    labelNames: ['tool', 'service'],
    buckets: [0.1, 0.5, 1, 2, 5, 10],
    registers: [this.registry]
  });

  recordRequest(tool: string, service: string, duration: number, success: boolean) {
    this.requestCounter.inc({
      tool,
      service,
      status: success ? 'success' : 'error'
    });

    this.requestDuration.observe({ tool, service }, duration / 1000);
  }

  getMetrics(): string {
    return this.registry.metrics();
  }
}
```

### 2. Alerting

**Critical Alerts**:
```yaml
# Prometheus alert rules
groups:
  - name: mcp_server
    rules:
      - alert: HighErrorRate
        expr: rate(mcp_requests_total{status="error"}[5m]) > 0.1
        for: 5m
        annotations:
          summary: "High error rate detected"

      - alert: ServiceDown
        expr: up{job="mcp-server"} == 0
        for: 1m
        annotations:
          summary: "MCP server is down"

      - alert: CircuitBreakerOpen
        expr: mcp_circuit_breaker_state == 1
        for: 5m
        annotations:
          summary: "Circuit breaker open for {{ $labels.service }}"
```

---

## Code Standards

### 1. TypeScript Best Practices

**Use Strict Mode**:
```json
{
  "compilerOptions": {
    "strict": true,
    "noImplicitAny": true,
    "strictNullChecks": true,
    "strictFunctionTypes": true
  }
}
```

**Use Zod for Schema Validation**:
```typescript
import { z } from 'zod';

const CreateOrderSchema = z.object({
  memberId: z.string().min(1),
  items: z.array(z.object({
    productId: z.string(),
    quantity: z.number().positive()
  })),
  requestId: z.string().optional()
});

type CreateOrderParams = z.infer<typeof CreateOrderSchema>;
```

### 2. Code Organization

**File Naming**:
- Use kebab-case: `order-service.ts`
- Test files: `order-service.test.ts`
- Types: `order-types.ts`

**Module Exports**:
```typescript
// Good: Named exports
export class OrderService { }
export interface Order { }

// Avoid: Default exports (harder to refactor)
export default OrderService;
```

### 3. Documentation

**JSDoc for Public APIs**:
```typescript
/**
 * Fetches an order by ID from the orders service.
 *
 * @param orderId - The unique order identifier
 * @param options - Optional fetch options
 * @returns Promise resolving to Order or error response
 *
 * @example
 * ```typescript
 * const order = await service.getOrder('ORD-123');
 * if (order.success) {
 *   console.log(order.data);
 * }
 * ```
 */
async getOrder(orderId: string, options?: FetchOptions): Promise<Result<Order>> {
  // Implementation
}
```

### 4. Linting and Formatting

**ESLint Configuration**:
```json
{
  "extends": [
    "eslint:recommended",
    "plugin:@typescript-eslint/recommended",
    "prettier"
  ],
  "rules": {
    "no-console": "warn",
    "@typescript-eslint/explicit-function-return-type": "error",
    "@typescript-eslint/no-unused-vars": "error"
  }
}
```

**Prettier Configuration**:
```json
{
  "semi": true,
  "trailingComma": "es5",
  "singleQuote": true,
  "printWidth": 100,
  "tabWidth": 2
}
```

---

## Summary Checklist

### Development
- [ ] Tools are workflow-oriented, not CRUD-focused
- [ ] Comprehensive tool descriptions with examples
- [ ] Zod schemas for all inputs
- [ ] Structured error responses
- [ ] Unit tests for all components
- [ ] Integration tests for tools
- [ ] JSDoc for public APIs

### Security
- [ ] OAuth 2.1 for HTTP transport
- [ ] Secrets in environment variables
- [ ] PII redaction enabled
- [ ] No secrets in logs or responses
- [ ] HTTPS-only API connections

### Performance
- [ ] Circuit breakers configured
- [ ] Rate limiting implemented
- [ ] Caching strategy defined
- [ ] Parallel execution where possible
- [ ] Request batching for GraphQL

### Deployment
- [ ] Dockerfile with multi-stage build
- [ ] Health checks implemented
- [ ] Structured logging
- [ ] Metrics collection
- [ ] Monitoring and alerts configured
- [ ] Zero-downtime deployment strategy

### Monitoring
- [ ] Request metrics tracked
- [ ] Error rates monitored
- [ ] Service health checks
- [ ] Circuit breaker states tracked
- [ ] Alerts configured

---

**Document Version**: 1.0
**Last Updated**: 2025-10-17
**Based On**: MCP 2025 Specification and Industry Best Practices
