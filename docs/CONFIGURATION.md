# Configuration Guide

This guide explains how to configure the Supply Chain API MCP Server for your environment.

## Table of Contents

- [Quick Start](#quick-start)
- [Service Registry Configuration](#service-registry-configuration)
- [Authentication Configuration](#authentication-configuration)
- [Server Configuration](#server-configuration)
- [Cache Configuration](#cache-configuration)
- [Pattern Learning Configuration](#pattern-learning-configuration)
- [Environment Variables](#environment-variables)
- [Security Best Practices](#security-best-practices)
- [Validation](#validation)

---

## Quick Start

1. **Copy example configuration files:**

```bash
cp config/services.example.json config/services.json
cp .env.example .env
```

2. **Edit configuration files:**
   - Update `config/services.json` with your API endpoints and auth settings
   - Add credentials to `.env` file

3. **Validate configuration:**

```bash
npm run validate-config
```

4. **Start the server:**

```bash
npm start
```

---

## Service Registry Configuration

The service registry defines all APIs that the MCP server can interact with.

### Configuration File Location

`config/services.json`

### Schema

```typescript
{
  "version": "1.0",
  "services": {
    [serviceId: string]: ServiceConfig
  }
}
```

### ServiceConfig Schema

```typescript
interface ServiceConfig {
  // Required fields
  name: string;                    // Human-readable service name
  type: "rest" | "graphql";        // API type
  enabled: boolean;                // Enable/disable service

  // Connection details (one required based on type)
  baseUrl?: string;                // For REST APIs
  endpoint?: string;               // For GraphQL APIs

  // Authentication (required)
  auth: AuthConfig;

  // Optional metadata
  description?: string;            // Service description
  tags?: string[];                // Categorization tags
  owner?: string;                  // Team/person responsible
  documentation?: string;          // Link to documentation

  // Advanced configuration
  timeout?: number;                // Request timeout in ms (default: 30000)
  retries?: number;                // Retry attempts (default: 3)
  rateLimit?: {                    // Rate limiting
    requestsPerSecond: number;
    burst?: number;                // Burst capacity
  };
  circuitBreaker?: {               // Circuit breaker settings
    threshold: number;             // Failures before opening (default: 5)
    timeout: number;               // Time in ms before retry (default: 60000)
  };
}
```

### Complete Example

```json
{
  "version": "1.0",
  "services": {
    "orders": {
      "name": "Orders Service",
      "description": "Handles order management and fulfillment",
      "type": "rest",
      "enabled": true,
      "baseUrl": "https://api.orders.internal.example.com",
      "auth": {
        "type": "bearer",
        "tokenEnvVar": "ORDERS_API_TOKEN"
      },
      "tags": ["orders", "fulfillment"],
      "owner": "orders-team@example.com",
      "documentation": "https://wiki.internal.example.com/orders-api",
      "timeout": 45000,
      "retries": 3,
      "rateLimit": {
        "requestsPerSecond": 10,
        "burst": 20
      },
      "circuitBreaker": {
        "threshold": 5,
        "timeout": 60000
      }
    },

    "catalog": {
      "name": "Product Catalog",
      "description": "Product information and inventory",
      "type": "graphql",
      "enabled": true,
      "endpoint": "https://api.catalog.internal.example.com/graphql",
      "auth": {
        "type": "apiKey",
        "apiKeyHeader": "X-Catalog-Key",
        "apiKeyEnvVar": "CATALOG_API_KEY"
      },
      "tags": ["products", "inventory"],
      "owner": "catalog-team@example.com",
      "timeout": 30000,
      "retries": 2,
      "rateLimit": {
        "requestsPerSecond": 20
      }
    },

    "members": {
      "name": "Member Service",
      "description": "Member profiles and authentication",
      "type": "rest",
      "enabled": true,
      "baseUrl": "https://api.members.internal.example.com",
      "auth": {
        "type": "oauth2",
        "tokenUrl": "https://auth.internal.example.com/oauth/token",
        "clientIdEnvVar": "MEMBER_SERVICE_CLIENT_ID",
        "clientSecretEnvVar": "MEMBER_SERVICE_CLIENT_SECRET",
        "scope": "read:members"
      },
      "tags": ["members", "auth"],
      "owner": "identity-team@example.com"
    },

    "fulfillment": {
      "name": "Fulfillment Service",
      "description": "Shipping and delivery tracking",
      "type": "rest",
      "enabled": true,
      "baseUrl": "https://api.fulfillment.internal.example.com",
      "auth": {
        "type": "basic",
        "usernameEnvVar": "FULFILLMENT_USER",
        "passwordEnvVar": "FULFILLMENT_PASS"
      },
      "tags": ["shipping", "fulfillment"],
      "owner": "logistics-team@example.com"
    }
  }
}
```

---

## Authentication Configuration

The MCP server supports multiple authentication methods. Configure auth per service in the service registry.

### Supported Auth Types

#### 1. Bearer Token

Static or environment-based bearer token authentication.

```json
{
  "auth": {
    "type": "bearer",
    "token": "your-static-token"  // NOT recommended
  }
}
```

**Recommended (using environment variables):**

```json
{
  "auth": {
    "type": "bearer",
    "tokenEnvVar": "SERVICE_API_TOKEN"
  }
}
```

**.env file:**
```
SERVICE_API_TOKEN=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

#### 2. API Key

API key in header or query parameter.

**Header-based:**
```json
{
  "auth": {
    "type": "apiKey",
    "apiKeyHeader": "X-API-Key",      // default: "X-API-Key"
    "apiKeyEnvVar": "SERVICE_API_KEY"
  }
}
```

**Query parameter-based:**
```json
{
  "auth": {
    "type": "apiKey",
    "apiKeyParam": "api_key",
    "apiKeyEnvVar": "SERVICE_API_KEY"
  }
}
```

**.env file:**
```
SERVICE_API_KEY=sk_live_1234567890abcdef
```

#### 3. Basic Authentication

Username and password authentication.

```json
{
  "auth": {
    "type": "basic",
    "usernameEnvVar": "SERVICE_USERNAME",
    "passwordEnvVar": "SERVICE_PASSWORD"
  }
}
```

**.env file:**
```
SERVICE_USERNAME=admin
SERVICE_PASSWORD=secure_password_here
```

#### 4. OAuth 2.0 (Client Credentials)

OAuth 2.0 with automatic token refresh.

```json
{
  "auth": {
    "type": "oauth2",
    "tokenUrl": "https://auth.example.com/oauth/token",
    "clientIdEnvVar": "SERVICE_CLIENT_ID",
    "clientSecretEnvVar": "SERVICE_CLIENT_SECRET",
    "scope": "read:data write:data"  // Optional
  }
}
```

**.env file:**
```
SERVICE_CLIENT_ID=client_abc123
SERVICE_CLIENT_SECRET=secret_xyz789
```

**Features:**
- Automatic token refresh when expired
- Token caching for performance
- Retry on 401 with fresh token

#### 5. Custom Authentication

For custom authentication schemes, use the plugin system.

```json
{
  "auth": {
    "type": "custom",
    "customProvider": "aws-signature-v4",
    "customConfig": {
      "region": "us-east-1",
      "service": "execute-api"
    }
  }
}
```

See [Custom Auth Providers](#custom-auth-providers) for implementation details.

### Custom Auth Providers

Create a custom auth provider by implementing the `AuthProvider` interface:

```typescript
// src/auth/providers/custom-provider.ts
import { AuthProvider, AuthConfig, Headers } from '../types';

export class CustomAuthProvider implements AuthProvider {
  async getHeaders(config: AuthConfig): Promise<Headers> {
    // Implement your auth logic
    return {
      'Authorization': 'CustomScheme your-token',
      'X-Custom-Header': 'value'
    };
  }

  async refresh?(config: AuthConfig): Promise<TokenInfo> {
    // Optional: Implement token refresh
  }

  async validate?(token: string): Promise<boolean> {
    // Optional: Implement token validation
  }
}
```

Register the provider in `src/engine/auth-manager.ts`:

```typescript
authManager.registerAuthProvider('custom-name', new CustomAuthProvider());
```

---

## Server Configuration

Server-level settings for the MCP server.

### Configuration File Location

`config/server.json`

### Schema

```json
{
  "server": {
    "name": "supply-chain-api-mcp",
    "version": "1.0.0",
    "logLevel": "info",
    "logFormat": "json"
  },
  "transport": {
    "type": "stdio"
  },
  "cache": {
    "enabled": true,
    "type": "memory",
    "defaultTTL": 300,
    "maxSize": 100,
    "schemaTTL": 3600,
    "responseTTL": 300,
    "patternTTL": 86400
  },
  "patternLearning": {
    "enabled": true,
    "storeType": "sqlite",
    "autoSave": true
  },
  "performance": {
    "maxConcurrentRequests": 10,
    "requestTimeout": 30000,
    "enableMetrics": true
  },
  "security": {
    "piiRedaction": {
      "enabled": true,
      "fieldsToRedact": ["email", "phone", "ssn", "creditCard"],
      "redactionPattern": "***REDACTED***"
    },
    "logPII": false,
    "validateSchemas": true
  }
}
```

### Configuration Options

#### Server Settings

```typescript
{
  "server": {
    "name": string;          // Server name (for identification)
    "version": string;       // Server version
    "logLevel": "debug" | "info" | "warn" | "error";
    "logFormat": "json" | "text";
  }
}
```

#### Transport Settings

```typescript
{
  "transport": {
    "type": "stdio" | "http";

    // HTTP transport settings (if type === "http")
    "http"?: {
      "port": number;
      "host": string;
      "cors": {
        "enabled": boolean;
        "origins": string[];
      };
    }
  }
}
```

**Note:** As per MCP 2025 best practices, use `stdio` for local integrations and Streamable HTTP for remote deployments.

#### Performance Settings

```typescript
{
  "performance": {
    "maxConcurrentRequests": number;  // Max parallel API calls
    "requestTimeout": number;         // Default timeout in ms
    "enableMetrics": boolean;         // Collect performance metrics
    "metricsPort"?: number;          // Prometheus metrics port (optional)
  }
}
```

---

## Cache Configuration

Configure caching behavior for improved performance.

### Cache Types

#### 1. Memory Cache (Default)

In-memory caching. Fast but limited by server memory.

```json
{
  "cache": {
    "enabled": true,
    "type": "memory",
    "maxSize": 100  // MB
  }
}
```

**Pros:**
- Fast access
- No external dependencies
- Simple setup

**Cons:**
- Lost on server restart
- Limited by available memory
- Not suitable for multi-instance deployments

#### 2. Redis Cache

Distributed caching using Redis.

```json
{
  "cache": {
    "enabled": true,
    "type": "redis",
    "redis": {
      "host": "localhost",
      "port": 6379,
      "password": "redis_password",
      "db": 0,
      "keyPrefix": "mcp:"
    }
  }
}
```

**.env file:**
```
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=your_redis_password
```

**Pros:**
- Persistent across restarts
- Shared across multiple server instances
- High performance
- Support for expiration

**Cons:**
- Requires Redis server
- Additional operational complexity

#### 3. SQLite Cache

File-based caching using SQLite.

```json
{
  "cache": {
    "enabled": true,
    "type": "sqlite",
    "sqlite": {
      "path": "./cache/cache.db"
    }
  }
}
```

**Pros:**
- Persistent across restarts
- No external dependencies
- Good for single-instance deployments

**Cons:**
- Slower than memory/Redis
- Not suitable for high concurrency

### Cache TTL Configuration

Configure different TTLs for different data types:

```json
{
  "cache": {
    "enabled": true,
    "defaultTTL": 300,      // 5 minutes
    "schemaTTL": 3600,      // 1 hour (schemas change infrequently)
    "responseTTL": 300,     // 5 minutes (API responses)
    "patternTTL": 86400     // 24 hours (learned patterns)
  }
}
```

### Selective Caching

Disable caching for specific services:

```json
{
  "services": {
    "real-time-inventory": {
      "name": "Real-time Inventory",
      "type": "rest",
      "baseUrl": "https://api.inventory.example.com",
      "cache": {
        "enabled": false  // Disable caching for this service
      }
    }
  }
}
```

---

## Pattern Learning Configuration

Configure the learning layer that improves performance over time.

```json
{
  "patternLearning": {
    "enabled": true,
    "storeType": "sqlite",
    "sqlite": {
      "path": "./data/patterns.db"
    },
    "autoSave": true,
    "minSuccessCount": 2,      // Save pattern after N successes
    "maxPatterns": 10000,       // Maximum patterns to store
    "cleanupOldPatterns": true,
    "cleanupThresholdDays": 90
  }
}
```

### Store Types

#### JSON Store

Simple file-based storage.

```json
{
  "patternLearning": {
    "enabled": true,
    "storeType": "json",
    "json": {
      "path": "./data/learned-patterns.json"
    }
  }
}
```

#### SQLite Store (Recommended)

Database-based storage with full-text search.

```json
{
  "patternLearning": {
    "enabled": true,
    "storeType": "sqlite",
    "sqlite": {
      "path": "./data/patterns.db"
    }
  }
}
```

---

## Environment Variables

All sensitive configuration should use environment variables.

### Required Variables

Create a `.env` file in the project root:

```bash
# Service API Credentials
ORDERS_API_TOKEN=your_orders_api_token
CATALOG_API_KEY=your_catalog_api_key
MEMBER_SERVICE_CLIENT_ID=your_client_id
MEMBER_SERVICE_CLIENT_SECRET=your_client_secret
FULFILLMENT_USER=your_username
FULFILLMENT_PASS=your_password

# Server Configuration
CONFIG_PATH=./config/services.json
SERVER_CONFIG_PATH=./config/server.json
CACHE_DIR=./cache
DATA_DIR=./data
LOG_LEVEL=info

# Cache Configuration (if using Redis)
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=your_redis_password
REDIS_DB=0

# Optional: Custom paths
MCP_HOME=/custom/path/to/mcp
```

### Environment Variable Naming Conventions

Follow these conventions for consistency:

1. **Service credentials:** `{SERVICE_NAME}_{CREDENTIAL_TYPE}`
   - Examples: `ORDERS_API_TOKEN`, `CATALOG_API_KEY`

2. **Configuration paths:** `{COMPONENT}_CONFIG_PATH`
   - Examples: `SERVICE_CONFIG_PATH`, `SERVER_CONFIG_PATH`

3. **Connection details:** `{SERVICE}_{DETAIL}`
   - Examples: `REDIS_HOST`, `REDIS_PORT`

### Loading Environment Variables

The server automatically loads variables from:
1. `.env` file in project root
2. System environment variables
3. Docker secrets (if running in container)

Priority order (highest to lowest):
1. System environment variables
2. `.env` file
3. Default values in configuration

---

## Security Best Practices

### 1. Never Commit Secrets

**DO:**
- Store secrets in `.env` (add to `.gitignore`)
- Use environment variables in config files
- Use secret management tools (AWS Secrets Manager, HashiCorp Vault)

**DON'T:**
- Hardcode credentials in config files
- Commit `.env` to version control
- Share credentials in chat/email

### 2. Use Least Privilege

Grant only the minimum necessary permissions:

```json
{
  "auth": {
    "type": "oauth2",
    "scope": "read:members"  // Not "read:* write:*"
  }
}
```

### 3. Rotate Credentials

Regularly rotate API credentials and tokens.

### 4. Enable PII Redaction

Protect sensitive data in logs:

```json
{
  "security": {
    "piiRedaction": {
      "enabled": true,
      "fieldsToRedact": ["email", "phone", "ssn", "creditCard", "address"]
    },
    "logPII": false
  }
}
```

### 5. Use HTTPS Only

Ensure all API endpoints use HTTPS:

```json
{
  "baseUrl": "https://api.example.com"  // ✓ Correct
  // "baseUrl": "http://api.example.com"  // ✗ Wrong
}
```

### 6. Implement Network Isolation

If possible, run the MCP server in a secure network zone with access controls.

### 7. Validate Configuration

Always validate configuration before deployment:

```bash
npm run validate-config
```

---

## Validation

### Configuration Validation Script

Validate your configuration before starting the server:

```bash
npm run validate-config
```

This checks:
- JSON syntax
- Required fields presence
- Type correctness
- Environment variable availability
- URL format validity
- Auth configuration completeness

### Manual Validation

You can also validate manually using the validation tool:

```typescript
import { validateConfig } from './src/config/validator';

const result = validateConfig('./config/services.json');

if (!result.valid) {
  console.error('Configuration errors:');
  result.errors.forEach(error => {
    console.error(`  - ${error.path}: ${error.message}`);
  });
}
```

### Common Validation Errors

#### 1. Missing Environment Variables

```
Error: Environment variable "ORDERS_API_TOKEN" not found
```

**Solution:** Add the variable to `.env` file

#### 2. Invalid URL Format

```
Error: services.orders.baseUrl: Invalid URL format
```

**Solution:** Ensure URL includes protocol (https://)

#### 3. Missing Required Fields

```
Error: services.orders: Missing required field "auth"
```

**Solution:** Add the required field to configuration

#### 4. Type Mismatch

```
Error: services.orders.timeout: Expected number, got string
```

**Solution:** Use correct data type (remove quotes from numbers)

---

## Configuration Examples

### Minimal Configuration

Simplest possible configuration:

```json
{
  "version": "1.0",
  "services": {
    "orders": {
      "name": "Orders API",
      "type": "rest",
      "enabled": true,
      "baseUrl": "https://api.orders.example.com",
      "auth": {
        "type": "bearer",
        "tokenEnvVar": "ORDERS_API_TOKEN"
      }
    }
  }
}
```

### Production Configuration

Full-featured production configuration:

```json
{
  "version": "1.0",
  "services": {
    "orders": {
      "name": "Orders Service",
      "description": "Production order management API",
      "type": "rest",
      "enabled": true,
      "baseUrl": "https://api.orders.example.com",
      "auth": {
        "type": "oauth2",
        "tokenUrl": "https://auth.example.com/oauth/token",
        "clientIdEnvVar": "ORDERS_CLIENT_ID",
        "clientSecretEnvVar": "ORDERS_CLIENT_SECRET",
        "scope": "read:orders"
      },
      "tags": ["orders", "production"],
      "owner": "orders-team@example.com",
      "documentation": "https://docs.internal.example.com/orders",
      "timeout": 45000,
      "retries": 3,
      "rateLimit": {
        "requestsPerSecond": 10,
        "burst": 20
      },
      "circuitBreaker": {
        "threshold": 5,
        "timeout": 60000
      }
    }
  }
}
```

### Multi-Environment Configuration

Use environment-specific config files:

```bash
config/
  services.development.json
  services.staging.json
  services.production.json
```

Load based on environment:

```bash
export NODE_ENV=production
export CONFIG_PATH=./config/services.${NODE_ENV}.json
npm start
```

---

## Troubleshooting

### Connection Issues

**Problem:** Cannot connect to API
**Check:**
1. Network connectivity: `curl https://api.example.com`
2. Firewall rules
3. VPN connection (if required)
4. URL correctness in config

### Authentication Failures

**Problem:** 401 Unauthorized errors
**Check:**
1. Credentials in `.env` are correct
2. Token hasn't expired
3. Proper scope/permissions granted
4. Auth type matches API requirements

### Rate Limiting

**Problem:** 429 Too Many Requests
**Solution:** Adjust rate limit in config:

```json
{
  "rateLimit": {
    "requestsPerSecond": 5,  // Reduce from 10
    "burst": 10              // Reduce burst capacity
  }
}
```

### Circuit Breaker Open

**Problem:** Circuit breaker preventing requests
**Check:**
1. Service health: Is the API actually down?
2. Recent error logs
3. Circuit breaker timeout settings

**Solution:**
- Wait for timeout period
- Fix underlying API issues
- Adjust threshold if too sensitive

---

## Migration Guide

### Updating from v0.x to v1.0

1. **Update schema version:**
```json
{
  "version": "1.0"  // Was "0.9"
}
```

2. **Update auth config:**
OAuth2 changes:
```json
// Old
{
  "auth": {
    "type": "oauth",
    "authUrl": "...",
    "tokenUrl": "..."
  }
}

// New
{
  "auth": {
    "type": "oauth2",
    "tokenUrl": "..."  // authUrl removed
  }
}
```

3. **Validate configuration:**
```bash
npm run validate-config
```

---

## Next Steps

- Review [API Reference](API.md) to understand available tools
- See [Examples](EXAMPLES.md) for usage patterns
- Read [Design Document](DESIGN.md) for architecture details

---

**Document Version:** 1.0
**Last Updated:** 2025-10-17
