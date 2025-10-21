# Observability Options for MCP Server

**Document Version**: 1.0
**Created**: 2025-10-21
**Purpose**: Practical guide to logging and observability options

---

## Quick Decision Matrix

| Scenario | Recommended Solution | Setup Time | Cost |
|----------|---------------------|------------|------|
| Local development | Pino with pino-pretty | 1 hour | Free |
| Small team (1-5 devs) | Pino + Seq | 2 hours | Free |
| Production (simple) | Pino + CloudWatch/GCP | 2-3 hours | Pay as you go |
| Production (complex) | OpenTelemetry + Jaeger | 4-5 hours | Free (self-hosted) |
| Enterprise | OpenTelemetry + Datadog | 5-6 hours | Paid |

---

## Option 1: Pino Structured Logging (Recommended) ⭐

### What You Get
- Fast structured logging (5-10x faster than Winston)
- JSON logs for machine parsing
- Pretty printing for development
- Cloud-ready (works with all platforms)

### Installation
```bash
npm install pino pino-pretty
```

### Implementation

**src/engine/logger.ts**:
```typescript
import pino from 'pino';

// Create base logger
export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',

  // Pretty print in development, JSON in production
  transport: process.env.NODE_ENV === 'development'
    ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'HH:MM:ss',
          ignore: 'pid,hostname'
        }
      }
    : undefined,

  // Base fields in every log
  base: {
    service: 'supply-chain-mcp',
    version: process.env.npm_package_version || '1.0.0',
    environment: process.env.NODE_ENV || 'development'
  },

  // Redact sensitive data
  redact: {
    paths: ['*.password', '*.token', '*.apiKey', '*.secret'],
    remove: true
  }
});

// Create child loggers for different modules
export const toolLogger = logger.child({ module: 'tools' });
export const apiLogger = logger.child({ module: 'api-client' });
export const learningLogger = logger.child({ module: 'pattern-learning' });
```

**Usage in tools**:
```typescript
import { toolLogger as logger } from '../../engine/logger.js';

async execute(input: CallRestApiInput) {
  const startTime = Date.now();

  logger.info({
    tool: 'call_rest_api',
    service: input.service,
    method: input.method,
    path: input.path
  }, 'Tool execution started');

  try {
    const result = await this.makeRequest(input);

    logger.info({
      tool: 'call_rest_api',
      service: input.service,
      duration: Date.now() - startTime,
      statusCode: result.statusCode,
      success: true
    }, 'Tool execution completed');

    return result;
  } catch (error) {
    logger.error({
      tool: 'call_rest_api',
      service: input.service,
      duration: Date.now() - startTime,
      error: {
        message: error.message,
        code: error.code,
        stack: error.stack
      }
    }, 'Tool execution failed');

    throw error;
  }
}
```

### Output Examples

**Development (pretty printed)**:
```
[14:32:15] INFO: Tool execution started
    tool: "call_rest_api"
    service: "coingecko"
    method: "GET"
    path: "/simple/price"

[14:32:15] INFO: Tool execution completed
    tool: "call_rest_api"
    service: "coingecko"
    duration: 234
    statusCode: 200
    success: true
```

**Production (JSON)**:
```json
{
  "level": 30,
  "time": 1698765432000,
  "service": "supply-chain-mcp",
  "version": "1.0.0",
  "module": "tools",
  "tool": "call_rest_api",
  "service": "coingecko",
  "duration": 234,
  "statusCode": 200,
  "success": true,
  "msg": "Tool execution completed"
}
```

### Where Logs Go

**Development**:
```bash
# Console with colors
npm run dev

# Save to file
npm run dev 2>&1 | tee logs/dev.log
```

**Production Options**:

1. **File Rotation**:
```bash
npm install pino-roll

# Configure in package.json
"start": "node dist/index.js | pino-roll --file logs/app.log --size 100M"
```

2. **AWS CloudWatch** (if running on AWS):
```bash
# Logs automatically captured by ECS/Lambda/EC2
npm start
```

3. **Google Cloud Logging**:
```bash
# Logs automatically captured by Cloud Run/GKE
npm start
```

4. **Docker logs**:
```bash
# View logs
docker logs -f container-id

# Or use log drivers
docker run --log-driver=json-file --log-opt max-size=10m ...
```

### Pros & Cons

**Pros**:
- ✅ Fast: 5-10x faster than Winston
- ✅ Simple: Easy to set up and use
- ✅ Cloud-ready: Works with all platforms
- ✅ Zero dependencies in production
- ✅ Automatic redaction of sensitive data
- ✅ Child loggers for context

**Cons**:
- ❌ No distributed tracing visualization
- ❌ No automatic trace correlation (need to add trace IDs manually)
- ❌ Manual log analysis (need to use grep/jq or log viewer)

**Estimated Setup Time**: 1-2 hours

---

## Option 2: Pino + Seq (Best Developer Experience)

### What You Get
- Everything from Option 1
- Beautiful web UI for log exploration
- Real-time log streaming
- Filtering, searching, grouping
- Query language for analysis

### Installation
```bash
npm install pino pino-seq

# Start Seq server with Docker
docker run -d --name seq \
  -p 5341:80 \
  -e ACCEPT_EULA=Y \
  -v /path/to/data:/data \
  datalust/seq
```

### Implementation

**src/engine/logger.ts**:
```typescript
import pino from 'pino';

const transports = [];

// Console transport for development
if (process.env.NODE_ENV === 'development') {
  transports.push({
    target: 'pino-pretty',
    options: { colorize: true }
  });
}

// Seq transport
if (process.env.SEQ_SERVER_URL) {
  transports.push({
    target: 'pino-seq',
    options: {
      serverUrl: process.env.SEQ_SERVER_URL,
      apiKey: process.env.SEQ_API_KEY,
      onError: (error) => console.error('Seq error:', error)
    }
  });
}

export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport: transports.length > 0 ? {
    targets: transports
  } : undefined
});
```

**.env**:
```bash
SEQ_SERVER_URL=http://localhost:5341
# SEQ_API_KEY=your-key-if-needed (optional)
```

### Seq UI Features

**Access**: http://localhost:5341

**Query Examples**:
```
# Find all errors
level = 'error'

# Find slow API calls
duration > 1000 and tool = 'call_rest_api'

# Find specific service calls
service = 'coingecko' and statusCode >= 400

# Group by tool
select count(*) from stream group by tool

# Find pattern learning events
module = 'pattern-learning' and success = true
```

**Dashboards**:
- Create custom dashboards
- Real-time charts
- Alerts on conditions

### Pros & Cons

**Pros**:
- ✅ Beautiful UI (better than grep/jq)
- ✅ Real-time streaming
- ✅ Powerful query language
- ✅ Free for personal use
- ✅ Self-hosted (no data leaves your system)
- ✅ Easy to share logs with team

**Cons**:
- ❌ Requires Docker/server
- ❌ Still no distributed tracing (just logs)
- ❌ Need to manage Seq instance

**Estimated Setup Time**: 2-3 hours

---

## Option 3: OpenTelemetry + Jaeger (Production-Grade Distributed Tracing)

### What You Get
- Distributed tracing across services
- Automatic span correlation
- Service dependency maps
- Performance analysis
- Metrics collection

### Installation
```bash
npm install \
  @opentelemetry/sdk-node \
  @opentelemetry/auto-instrumentations-node \
  @opentelemetry/exporter-trace-otlp-http \
  @opentelemetry/api

# Start Jaeger with Docker
docker run -d --name jaeger \
  -p 16686:16686 \
  -p 4318:4318 \
  jaegertracing/all-in-one:latest
```

### Implementation

**src/engine/tracing.ts**:
```typescript
import { NodeSDK } from '@opentelemetry/sdk-node';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import { Resource } from '@opentelemetry/resources';
import { SemanticResourceAttributes } from '@opentelemetry/semantic-conventions';

// Configure OpenTelemetry SDK
export function initTracing() {
  const sdk = new NodeSDK({
    resource: new Resource({
      [SemanticResourceAttributes.SERVICE_NAME]: 'supply-chain-mcp',
      [SemanticResourceAttributes.SERVICE_VERSION]: '1.0.0',
    }),

    // Export traces to Jaeger
    traceExporter: new OTLPTraceExporter({
      url: process.env.OTEL_EXPORTER_OTLP_ENDPOINT || 'http://localhost:4318/v1/traces',
    }),

    // Auto-instrument common libraries
    instrumentations: [
      getNodeAutoInstrumentations({
        // Automatically traces:
        // - HTTP/HTTPS requests
        // - Database queries
        // - File system operations
        '@opentelemetry/instrumentation-http': {
          ignoreIncomingPaths: ['/health', '/metrics'],
        },
      }),
    ],
  });

  sdk.start();

  // Graceful shutdown
  process.on('SIGTERM', () => {
    sdk.shutdown()
      .then(() => console.log('Tracing terminated'))
      .catch((error) => console.error('Error terminating tracing', error))
      .finally(() => process.exit(0));
  });

  return sdk;
}
```

**src/index.ts** (initialize tracing first):
```typescript
// Initialize tracing BEFORE importing other modules
import { initTracing } from './engine/tracing.js';

if (process.env.ENABLE_TRACING === 'true') {
  initTracing();
}

// Now import everything else
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
// ... rest of imports
```

**Manual instrumentation in tools**:
```typescript
import { trace, context, SpanStatusCode } from '@opentelemetry/api';

const tracer = trace.getTracer('supply-chain-mcp-tools');

async execute(input: CallRestApiInput) {
  // Create a span for this tool execution
  return tracer.startActiveSpan('call_rest_api', async (span) => {
    // Add attributes
    span.setAttribute('service', input.service);
    span.setAttribute('method', input.method);
    span.setAttribute('path', input.path);

    try {
      const result = await this.makeRequest(input);

      // Record success
      span.setAttribute('statusCode', result.statusCode);
      span.setStatus({ code: SpanStatusCode.OK });

      return result;
    } catch (error) {
      // Record error
      span.recordException(error);
      span.setStatus({
        code: SpanStatusCode.ERROR,
        message: error.message,
      });

      throw error;
    } finally {
      span.end();
    }
  });
}
```

### Jaeger UI

**Access**: http://localhost:16686

**What You See**:
- **Service Map**: Visual graph of service dependencies
- **Traces**: Timeline of requests across services
- **Spans**: Individual operations within a trace
- **Performance**: Latency analysis, bottleneck identification

**Example Trace**:
```
call_rest_api (5.2s)
├─ auth_manager.getAuthHeaders (0.1s)
│  └─ oauth2_provider.getToken (0.1s)
│     └─ HTTP POST /oauth/token (0.08s)
├─ rest_client.request (5.0s)
│  ├─ HTTP GET /api/coingecko/simple/price (4.9s)
│  └─ cache_manager.set (0.1s)
└─ pattern_learning.recordUsage (0.1s)
   └─ sqlite.insert (0.05s)
```

### Where Data Goes

**Option A: Self-Hosted Jaeger** (Free)
```bash
# All-in-one (development)
docker run -d -p 16686:16686 -p 4318:4318 jaegertracing/all-in-one

# Production (with Elasticsearch)
# See: https://www.jaegertracing.io/docs/deployment/
```

**Option B: Cloud Platforms** (Paid)

1. **Datadog**:
```typescript
import { DatadogSpanExporter } from '@opentelemetry/exporter-datadog';

traceExporter: new DatadogSpanExporter({
  serviceName: 'supply-chain-mcp',
  agentUrl: 'http://localhost:8126',
})
```

2. **Honeycomb**:
```typescript
traceExporter: new OTLPTraceExporter({
  url: 'https://api.honeycomb.io/v1/traces',
  headers: {
    'x-honeycomb-team': process.env.HONEYCOMB_API_KEY,
  },
})
```

3. **AWS X-Ray**:
```bash
npm install @opentelemetry/exporter-aws-xray
```

4. **Google Cloud Trace**:
```bash
npm install @google-cloud/opentelemetry-cloud-trace-exporter
```

### Pros & Cons

**Pros**:
- ✅ Complete distributed tracing
- ✅ Automatic instrumentation
- ✅ Service dependency visualization
- ✅ Performance bottleneck identification
- ✅ Industry standard (works everywhere)
- ✅ Rich ecosystem

**Cons**:
- ❌ Complex setup (4-5 hours)
- ❌ Requires external service (Jaeger/cloud)
- ❌ Performance overhead (~1-5%)
- ❌ Overkill for single-service deployments

**Estimated Setup Time**: 4-5 hours

---

## Recommendation for Your Use Case

Based on your Vercel AI SDK integration needs, here's what I recommend:

### Phase 1: Start with Pino (Now)
**Why**:
- Simple, fast, gets you 80% of the value
- 1-2 hour implementation
- Good enough for debugging AI agent issues
- Cloud-ready (works with Vercel, AWS, GCP)

**What to log**:
- Tool execution (start/end/duration)
- API calls (service/endpoint/status)
- Errors with full context
- Pattern learning events
- Cache hits/misses

### Phase 2: Add Seq for Development (Optional)
**Why**:
- Better log exploration UI
- Easier debugging during development
- Nice for team collaboration

**When**: After Phase 1 is working, if you want better DX

### Phase 3: OpenTelemetry for Production (If Needed)
**Why**:
- Only if you have multiple services
- Only if you need distributed tracing
- Only if you have performance issues to debug

**When**:
- You have 3+ services that call each other
- You're debugging complex multi-service workflows
- You need to track requests across service boundaries

---

## Implementation Plan

I propose we start with **Option 1 (Pino)** because:

1. ✅ **Solves your immediate need**: Debug AI agent behavior
2. ✅ **Fast to implement**: 1-2 hours
3. ✅ **Cloud-ready**: Works with Vercel AI SDK
4. ✅ **Upgrade path**: Can add Seq or OpenTelemetry later
5. ✅ **Minimal dependencies**: Just pino + pino-pretty

### Implementation Steps

**Step 1: Install Pino** (5 min)
```bash
npm install pino pino-pretty
```

**Step 2: Create Logger** (15 min)
- Create `src/engine/logger.ts`
- Configure base logger with redaction
- Create child loggers for modules

**Step 3: Add to Tools** (30-45 min)
- Instrument all 8 tools
- Log execution start/end
- Log errors with context

**Step 4: Add to Engine** (30 min)
- Instrument API clients
- Log cache hits/misses
- Log pattern learning events

**Step 5: Test & Refine** (15 min)
- Run server and verify logs
- Adjust log levels
- Add missing context

**Total**: 1.5-2 hours

---

## Example .env Configuration

```bash
# Logging
LOG_LEVEL=info  # debug | info | warn | error
NODE_ENV=development  # development | production

# Option 2: Seq (if using)
# SEQ_SERVER_URL=http://localhost:5341
# SEQ_API_KEY=your-key

# Option 3: OpenTelemetry (if using)
# ENABLE_TRACING=true
# OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318/v1/traces
```

---

## Comparison Summary

| Feature | Pino | Pino + Seq | OpenTelemetry |
|---------|------|------------|---------------|
| Setup Time | 1-2h | 2-3h | 4-5h |
| Performance Overhead | Minimal | Minimal | 1-5% |
| External Dependencies | None | Docker | Jaeger/Cloud |
| Log Visualization | Terminal/Files | Web UI | Trace UI |
| Distributed Tracing | ❌ | ❌ | ✅ |
| Automatic Instrumentation | ❌ | ❌ | ✅ |
| Cloud Integration | ✅ | ✅ | ✅ |
| Cost | Free | Free | Free (self-hosted) |
| Best For | Most use cases | Dev teams | Multi-service |

---

## Conclusion

**For your AI agent with Vercel AI SDK**, start with **Pino** (Option 1):
- Gets you observability quickly
- Easy to debug AI agent behavior
- Cloud-ready for production
- Can upgrade to Seq or OpenTelemetry later if needed

OpenTelemetry is powerful but overkill unless you have:
- Multiple services calling each other
- Complex distributed workflows
- Performance bottlenecks to debug

---

**Next Step**: Shall I implement Pino logging (Option 1) now? It will take 1-2 hours and give you immediate visibility into AI agent behavior.

---

**Document Version**: 1.0
**Last Updated**: 2025-10-21
**Recommendation**: Start with Pino, upgrade if needed
