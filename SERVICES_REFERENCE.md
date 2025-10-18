# Available Services Reference

This document lists all configured services in the MCP server, organized by category and authentication requirements.

**Last Updated:** 2025-10-18
**Total Services:** 13 (8 REST, 2 GraphQL, 3 templates)
**Working Services (No Auth Required):** 8
**API Key Required:** 2 (disabled by default)
**Template Services:** 3 (disabled - for your own APIs)

---

## ✅ Public APIs (No Authentication Required)

These services work immediately without any setup. Just start the server and use them!

### REST APIs

#### 1. JSONPlaceholder
- **Service ID:** `jsonplaceholder`
- **Type:** REST
- **Auth:** None
- **Base URL:** https://jsonplaceholder.typicode.com
- **Description:** Free fake REST API for testing - perfect for demos and testing
- **Resources:** posts, comments, users, todos, albums, photos
- **Use Cases:** Testing, demonstrations, learning
- **Example:**
  ```
  GET /posts → Get all posts
  GET /posts/1 → Get specific post
  GET /posts/1/comments → Get comments for post
  POST /posts → Create new post (fake)
  ```

#### 2. HTTPBin
- **Service ID:** `httpbin`
- **Type:** REST
- **Auth:** None
- **Base URL:** https://httpbin.org
- **Description:** HTTP Request & Response Service - test headers, methods, status codes
- **Use Cases:** Testing HTTP methods, debugging, request inspection
- **Example:**
  ```
  GET /get → Echo GET request
  POST /post → Echo POST request with body
  GET /headers → See all request headers
  GET /status/404 → Test error handling
  ```

#### 3. CoinGecko
- **Service ID:** `coingecko`
- **Type:** REST
- **Auth:** None
- **Base URL:** https://api.coingecko.com/api/v3
- **Description:** Cryptocurrency prices, market data, and historical charts
- **Use Cases:** Crypto prices, market cap, trading volume
- **Example:**
  ```
  GET /simple/price?ids=bitcoin&vs_currencies=usd → BTC price
  GET /coins/markets?vs_currency=usd&order=market_cap_desc → Top coins
  GET /coins/ethereum → Detailed Ethereum data
  ```

#### 4. CoinCap
- **Service ID:** `coincap`
- **Type:** REST
- **Auth:** None
- **Base URL:** https://api.coincap.io/v2
- **Description:** Real-time cryptocurrency pricing and market data
- **Use Cases:** Crypto asset data, price history
- **Example:**
  ```
  GET /assets → Top crypto assets
  GET /assets/bitcoin → Bitcoin details
  GET /assets/bitcoin/history?interval=h1 → Hourly price history
  ```

#### 5. Coinbase Public API
- **Service ID:** `coinbase`
- **Type:** REST
- **Auth:** None
- **Base URL:** https://api.coinbase.com/v2
- **Description:** Cryptocurrency exchange rates from Coinbase
- **Use Cases:** Exchange rates, spot prices
- **Example:**
  ```
  GET /exchange-rates?currency=BTC → Bitcoin exchange rates
  GET /prices/BTC-USD/spot → BTC-USD spot price
  GET /currencies → All supported currencies
  ```

#### 6. Exchange Rate API
- **Service ID:** `exchangerate`
- **Type:** REST
- **Auth:** None
- **Base URL:** https://api.exchangerate-api.com/v4
- **Description:** Foreign exchange rates and currency conversion
- **Use Cases:** Forex rates, currency conversion
- **Example:**
  ```
  GET /latest/USD → USD exchange rates to all currencies
  GET /latest/EUR → EUR exchange rates
  ```

### GraphQL APIs

#### 7. Countries GraphQL API
- **Service ID:** `countries`
- **Type:** GraphQL
- **Auth:** None
- **Endpoint:** https://countries.trevorblades.com/graphql
- **Description:** Comprehensive country data including languages, currencies, continents
- **Use Cases:** Geographic data, country information
- **Example Query:**
  ```graphql
  {
    country(code: "CA") {
      name
      capital
      currency
      languages {
        name
      }
    }
  }
  ```

#### 8. SpaceX GraphQL API
- **Service ID:** `spacex`
- **Type:** GraphQL
- **Auth:** None
- **Endpoint:** https://spacex-production.up.railway.app/
- **Description:** SpaceX data including launches, rockets, capsules, missions
- **Use Cases:** Space data, launch information
- **Example Query:**
  ```graphql
  {
    launches(limit: 5) {
      mission_name
      launch_date_utc
      rocket {
        rocket_name
      }
    }
  }
  ```

---

## 🔑 APIs Requiring API Keys (Free Tier Available)

These services are **disabled by default**. To enable them:
1. Sign up for a free API key
2. Add the key to your `.env` file
3. Set `"enabled": true` in `config/services.json`

### Stock Market APIs

#### 9. Polygon.io
- **Service ID:** `polygon`
- **Type:** REST
- **Auth:** API Key (in Authorization header)
- **Status:** ⚠️ Disabled (requires API key)
- **Free Tier:** 500 requests/day
- **Sign Up:** https://polygon.io
- **Base URL:** https://api.polygon.io
- **Environment Variable:** `POLYGON_API_KEY`
- **Documentation:** https://polygon.io/docs
- **Description:** Professional-grade stock market data, quotes, and aggregates
- **Use Cases:** Stock quotes, daily aggregates, historical data
- **Example:**
  ```
  GET /v2/aggs/ticker/AAPL/prev → Apple previous day
  GET /v2/aggs/ticker/TSLA/range/1/day/2024-01-01/2024-01-31 → Tesla daily data
  ```

#### 10. Alpha Vantage
- **Service ID:** `alphavantage`
- **Type:** REST
- **Auth:** API Key (in X-API-Key header)
- **Status:** ⚠️ Disabled (requires API key)
- **Free Tier:** 25 requests/day
- **Sign Up:** https://www.alphavantage.co/support/#api-key
- **Base URL:** https://www.alphavantage.co
- **Environment Variable:** `ALPHAVANTAGE_API_KEY`
- **Documentation:** https://www.alphavantage.co/documentation/
- **Description:** Stock market data, forex, and cryptocurrency data
- **Use Cases:** Real-time quotes, intraday data, technical indicators
- **Example:**
  ```
  GET /query?function=GLOBAL_QUOTE&symbol=MSFT → Microsoft quote
  GET /query?function=TIME_SERIES_INTRADAY&symbol=AAPL&interval=5min → Apple intraday
  ```

---

## 📋 Template Services (For Your Own APIs)

These are **disabled templates** showing how to configure different authentication types. Copy and customize for your own APIs.

#### 11. Bearer Token Template
- **Service ID:** `example-bearer`
- **Type:** REST
- **Auth:** Bearer Token
- **Status:** ⚠️ Disabled (template only)
- **Environment Variable:** `EXAMPLE_BEARER_TOKEN`
- **Use For:** Most modern APIs, GitHub API, Stripe API, etc.
- **Configuration Example:**
  ```json
  {
    "auth": {
      "type": "bearer",
      "bearerToken": "${YOUR_SERVICE_BEARER_TOKEN}"
    }
  }
  ```

#### 12. HTTP Basic Auth Template
- **Service ID:** `example-basic`
- **Type:** REST
- **Auth:** HTTP Basic Authentication
- **Status:** ⚠️ Disabled (template only)
- **Environment Variables:** `EXAMPLE_USERNAME`, `EXAMPLE_PASSWORD`
- **Use For:** Legacy APIs, simple authentication
- **Configuration Example:**
  ```json
  {
    "auth": {
      "type": "basic",
      "username": "${YOUR_SERVICE_USERNAME}",
      "password": "${YOUR_SERVICE_PASSWORD}"
    }
  }
  ```

#### 13. OAuth2 Template
- **Service ID:** `example-oauth2`
- **Type:** REST
- **Auth:** OAuth2 Client Credentials
- **Status:** ⚠️ Disabled (template only)
- **Environment Variables:** `EXAMPLE_CLIENT_ID`, `EXAMPLE_CLIENT_SECRET`
- **Use For:** Enterprise APIs, OAuth2-enabled services
- **Configuration Example:**
  ```json
  {
    "auth": {
      "type": "oauth2",
      "clientId": "${YOUR_SERVICE_CLIENT_ID}",
      "clientSecret": "${YOUR_SERVICE_CLIENT_SECRET}",
      "tokenUrl": "https://api.yourservice.com/oauth/token",
      "scope": "read write"
    }
  }
  ```

---

## Quick Start Guide

### Test Immediately (No Setup)

You can test these services right now without any configuration:

```bash
# 1. Build the server
npm run build

# 2. Configure MCP server in Claude Code
claude mcp add supply-chain-api node /path/to/dist/index.js

# 3. Open Claude Code and try:
```

**Example prompts:**
- "Get Bitcoin price from coingecko"
- "Get all posts from jsonplaceholder"
- "Query the countries API for information about Canada"
- "Get SpaceX launch data using GraphQL"
- "Discover what endpoints are available for 'posts' on jsonplaceholder"

### Enable Stock Market APIs (Optional)

1. **Get API Keys:**
   - Polygon.io: https://polygon.io (500 free requests/day)
   - Alpha Vantage: https://www.alphavantage.co/support/#api-key (25 free requests/day)

2. **Create .env file:**
   ```bash
   cp .env.example .env
   # Edit .env and add your API keys
   ```

3. **Enable in config/services.json:**
   ```json
   {
     "polygon": {
       "enabled": true
     },
     "alphavantage": {
       "enabled": true
     }
   }
   ```

4. **Rebuild and test:**
   ```bash
   npm run build
   # Now you can query stock data!
   ```

### Add Your Own API

1. **Copy a template service** from `config/services.json`
2. **Choose authentication type** (bearer, apiKey, basic, oauth2, none)
3. **Add credentials to .env** (if needed)
4. **Set enabled: true**
5. **Test with Claude Code!**

---

## Service Statistics

| Category | Count | Auth Required | Working Now |
|----------|-------|---------------|-------------|
| Public REST APIs | 6 | No | ✅ Yes |
| Public GraphQL APIs | 2 | No | ✅ Yes |
| Stock Market APIs | 2 | Yes (free) | ⚠️ Need API key |
| Template Services | 3 | Varies | ⚠️ Disabled |
| **Total** | **13** | **2/13** | **8/13** |

### By Authentication Type

| Auth Type | Count | Examples |
|-----------|-------|----------|
| None | 8 | JSONPlaceholder, CoinGecko, Countries |
| API Key | 2 | Polygon.io, Alpha Vantage |
| Bearer | 1 | Template (for your APIs) |
| Basic | 1 | Template (for your APIs) |
| OAuth2 | 1 | Template (for your APIs) |

---

## Related Documentation

- **Configuration Guide:** `docs/CONFIGURATION.md` - Full config reference
- **Testing Guide:** `TESTING_GUIDE.md` - How to test all services in Claude Code
- **API Reference:** `docs/API.md` - MCP tool specifications
- **Environment Variables:** `.env.example` - Template with all variables
- **Examples:** `docs/EXAMPLES.md` - Usage examples and workflows

---

## Need Help?

**Testing in Claude Code:** See `TESTING_GUIDE.md`
**Adding New Services:** See `docs/CONFIGURATION.md`
**Authentication Issues:** Check `.env` file and `config/services.json`
**API Not Working:** Verify service is `"enabled": true` in config

**All 8 public services work without any setup - start testing immediately!** 🚀
