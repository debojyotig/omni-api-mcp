# Local Standalone Agent MVP

## Overview

A local-first, desktop application that provides an AI-powered interface to omni-api-mcp. Runs entirely on your local machine with no cloud dependencies, supports enterprise LLM gateways with OAuth2, and provides a reactive, crash-resistant user experience.

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Desktop Application                       │
│  ┌────────────────────────────────────────────────────────┐ │
│  │              Electron + React Frontend                  │ │
│  │  • Chat Interface                                       │ │
│  │  • Agent Selection (On-Call, Incident, User Stories)   │ │
│  │  • Real-time Streaming Response                         │ │
│  │  • Configuration UI                                     │ │
│  └────────────────────────────────────────────────────────┘ │
│                            ↕                                 │
│  ┌────────────────────────────────────────────────────────┐ │
│  │              Node.js Backend (IPC)                      │ │
│  │  • Agent Orchestrator                                   │ │
│  │  • Response Size Manager                                │ │
│  │  • LLM Gateway Client (OAuth2)                          │ │
│  │  • MCP Client for omni-api-mcp                          │ │
│  └────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
                            ↕
        ┌───────────────────┴───────────────────┐
        ↓                                       ↓
┌──────────────────┐                  ┌──────────────────┐
│  omni-api-mcp    │                  │  Org LLM Gateway │
│  (MCP Server)    │                  │  (OAuth2)        │
│  • DataDog       │                  │  • Azure OpenAI  │
│  • GitHub        │                  │  • AWS Bedrock   │
│  • ServiceNow    │                  │  • GCP Vertex    │
│  • 30+ Services  │                  │  • Custom Models │
└──────────────────┘                  └──────────────────┘
```

## Tech Stack

### Frontend
- **Electron** - Desktop application framework
- **React 18** - UI framework with concurrent features
- **TanStack Query** - Reactive data fetching and caching
- **Zustand** - Lightweight state management
- **Tailwind CSS** - Styling
- **shadcn/ui** - Pre-built components
- **React Markdown** - Render AI responses

### Backend
- **Node.js** - Runtime
- **TypeScript** - Type safety
- **MCP SDK** - Connect to omni-api-mcp
- **OpenAI SDK** - LLM interface (works with Azure, Bedrock via adapters)
- **Axios** - HTTP client for LLM gateway
- **RxJS** - Reactive streams for efficiency

## Key Features

### 1. Multi-LLM Provider Support

```typescript
// config/llm-providers.ts
export interface LLMProviderConfig {
  id: string;
  name: string;
  type: 'azure' | 'bedrock' | 'vertex' | 'openai' | 'custom';
  endpoint: string;
  auth: {
    type: 'oauth2' | 'api-key' | 'iam';
    oauth2?: {
      clientId: string;
      clientSecret: string;
      tokenEndpoint: string;
      scopes: string[];
    };
    apiKey?: string;
  };
  models: {
    id: string;
    name: string;
    maxTokens: number;
    supportsStreaming: boolean;
  }[];
}

// Example configurations
export const PROVIDER_CONFIGS: Record<string, LLMProviderConfig> = {
  azureOpenAI: {
    id: 'azure-openai',
    name: 'Azure OpenAI (Org Gateway)',
    type: 'azure',
    endpoint: 'https://your-org-gateway.com/azure/openai',
    auth: {
      type: 'oauth2',
      oauth2: {
        clientId: process.env.AZURE_CLIENT_ID!,
        clientSecret: process.env.AZURE_CLIENT_SECRET!,
        tokenEndpoint: 'https://login.microsoftonline.com/{tenant}/oauth2/v2.0/token',
        scopes: ['https://cognitiveservices.azure.com/.default']
      }
    },
    models: [
      {
        id: 'gpt-4-turbo',
        name: 'GPT-4 Turbo',
        maxTokens: 128000,
        supportsStreaming: true
      },
      {
        id: 'gpt-4',
        name: 'GPT-4',
        maxTokens: 8192,
        supportsStreaming: true
      }
    ]
  },

  awsBedrock: {
    id: 'aws-bedrock',
    name: 'AWS Bedrock (Org Gateway)',
    type: 'bedrock',
    endpoint: 'https://your-org-gateway.com/bedrock',
    auth: {
      type: 'oauth2',
      oauth2: {
        clientId: process.env.AWS_CLIENT_ID!,
        clientSecret: process.env.AWS_CLIENT_SECRET!,
        tokenEndpoint: 'https://your-org-gateway.com/oauth2/token',
        scopes: ['bedrock:invoke']
      }
    },
    models: [
      {
        id: 'anthropic.claude-3-5-sonnet-20241022-v2:0',
        name: 'Claude 3.5 Sonnet',
        maxTokens: 200000,
        supportsStreaming: true
      },
      {
        id: 'anthropic.claude-3-opus-20240229-v1:0',
        name: 'Claude 3 Opus',
        maxTokens: 200000,
        supportsStreaming: true
      }
    ]
  },

  gcpVertex: {
    id: 'gcp-vertex',
    name: 'GCP Vertex AI (Org Gateway)',
    type: 'vertex',
    endpoint: 'https://your-org-gateway.com/vertex',
    auth: {
      type: 'oauth2',
      oauth2: {
        clientId: process.env.GCP_CLIENT_ID!,
        clientSecret: process.env.GCP_CLIENT_SECRET!,
        tokenEndpoint: 'https://oauth2.googleapis.com/token',
        scopes: ['https://www.googleapis.com/auth/cloud-platform']
      }
    },
    models: [
      {
        id: 'claude-3-5-sonnet@20241022',
        name: 'Claude 3.5 Sonnet',
        maxTokens: 200000,
        supportsStreaming: true
      },
      {
        id: 'gemini-1.5-pro',
        name: 'Gemini 1.5 Pro',
        maxTokens: 1000000,
        supportsStreaming: true
      }
    ]
  }
};
```

### 2. OAuth2 Authentication Manager

```typescript
// lib/auth/oauth2-manager.ts
import axios from 'axios';
import { EventEmitter } from 'events';

export interface OAuth2Token {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  scopes: string[];
}

export class OAuth2Manager extends EventEmitter {
  private tokens: Map<string, OAuth2Token> = new Map();
  private refreshTimers: Map<string, NodeJS.Timeout> = new Map();

  async authenticate(providerId: string, config: LLMProviderConfig): Promise<OAuth2Token> {
    const { oauth2 } = config.auth;
    if (!oauth2) throw new Error('OAuth2 config not found');

    try {
      const response = await axios.post(
        oauth2.tokenEndpoint,
        new URLSearchParams({
          grant_type: 'client_credentials',
          client_id: oauth2.clientId,
          client_secret: oauth2.clientSecret,
          scope: oauth2.scopes.join(' ')
        }),
        {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
        }
      );

      const token: OAuth2Token = {
        accessToken: response.data.access_token,
        refreshToken: response.data.refresh_token,
        expiresAt: Date.now() + (response.data.expires_in * 1000),
        scopes: oauth2.scopes
      };

      this.tokens.set(providerId, token);
      this.scheduleRefresh(providerId, config, token.expiresAt);

      this.emit('authenticated', { providerId, token });
      return token;
    } catch (error) {
      this.emit('auth-error', { providerId, error });
      throw new Error(`OAuth2 authentication failed for ${providerId}: ${error.message}`);
    }
  }

  async getToken(providerId: string, config: LLMProviderConfig): Promise<string> {
    let token = this.tokens.get(providerId);

    // Check if token exists and is still valid (with 5 min buffer)
    if (!token || token.expiresAt < Date.now() + 300000) {
      token = await this.authenticate(providerId, config);
    }

    return token.accessToken;
  }

  private scheduleRefresh(providerId: string, config: LLMProviderConfig, expiresAt: number) {
    // Clear existing timer
    const existingTimer = this.refreshTimers.get(providerId);
    if (existingTimer) clearTimeout(existingTimer);

    // Refresh 5 minutes before expiration
    const refreshAt = expiresAt - 300000;
    const delay = refreshAt - Date.now();

    if (delay > 0) {
      const timer = setTimeout(() => {
        this.authenticate(providerId, config).catch(err => {
          console.error(`Failed to refresh token for ${providerId}:`, err);
        });
      }, delay);

      this.refreshTimers.set(providerId, timer);
    }
  }

  clearTokens() {
    this.tokens.clear();
    this.refreshTimers.forEach(timer => clearTimeout(timer));
    this.refreshTimers.clear();
  }
}
```

### 3. Universal LLM Client

```typescript
// lib/llm/universal-client.ts
import { OAuth2Manager } from '../auth/oauth2-manager';
import axios, { AxiosInstance } from 'axios';
import { Observable } from 'rxjs';

export interface LLMMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LLMResponse {
  content: string;
  model: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  finishReason: 'stop' | 'length' | 'content_filter';
}

export class UniversalLLMClient {
  private oauth2Manager: OAuth2Manager;
  private httpClients: Map<string, AxiosInstance> = new Map();

  constructor(oauth2Manager: OAuth2Manager) {
    this.oauth2Manager = oauth2Manager;
  }

  async sendMessage(
    providerId: string,
    modelId: string,
    messages: LLMMessage[],
    options?: {
      temperature?: number;
      maxTokens?: number;
      stream?: boolean;
    }
  ): Promise<LLMResponse | Observable<string>> {
    const config = PROVIDER_CONFIGS[providerId];
    if (!config) throw new Error(`Unknown provider: ${providerId}`);

    const token = await this.oauth2Manager.getToken(providerId, config);
    const client = this.getHttpClient(providerId, token);

    // Transform request based on provider type
    const request = this.transformRequest(config.type, modelId, messages, options);

    if (options?.stream) {
      return this.streamResponse(client, config, request);
    } else {
      return this.sendRequest(client, config, request);
    }
  }

  private getHttpClient(providerId: string, token: string): AxiosInstance {
    if (!this.httpClients.has(providerId)) {
      const config = PROVIDER_CONFIGS[providerId];
      const client = axios.create({
        baseURL: config.endpoint,
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        timeout: 60000
      });
      this.httpClients.set(providerId, client);
    }

    // Update token in case it was refreshed
    const client = this.httpClients.get(providerId)!;
    client.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    return client;
  }

  private transformRequest(
    providerType: string,
    modelId: string,
    messages: LLMMessage[],
    options?: any
  ): any {
    switch (providerType) {
      case 'azure':
        return {
          model: modelId,
          messages: messages,
          temperature: options?.temperature ?? 0.7,
          max_tokens: options?.maxTokens ?? 4096,
          stream: options?.stream ?? false
        };

      case 'bedrock':
        // AWS Bedrock uses different format for Claude models
        if (modelId.startsWith('anthropic.claude')) {
          return {
            modelId: modelId,
            contentType: 'application/json',
            accept: 'application/json',
            body: JSON.stringify({
              anthropic_version: 'bedrock-2023-05-31',
              max_tokens: options?.maxTokens ?? 4096,
              messages: messages.filter(m => m.role !== 'system'),
              system: messages.find(m => m.role === 'system')?.content,
              temperature: options?.temperature ?? 0.7
            })
          };
        }
        break;

      case 'vertex':
        // GCP Vertex AI format
        return {
          model: modelId,
          messages: messages,
          generationConfig: {
            temperature: options?.temperature ?? 0.7,
            maxOutputTokens: options?.maxTokens ?? 4096
          }
        };

      default:
        // OpenAI-compatible format (default)
        return {
          model: modelId,
          messages: messages,
          temperature: options?.temperature ?? 0.7,
          max_tokens: options?.maxTokens ?? 4096,
          stream: options?.stream ?? false
        };
    }
  }

  private async sendRequest(
    client: AxiosInstance,
    config: LLMProviderConfig,
    request: any
  ): Promise<LLMResponse> {
    try {
      const endpoint = this.getEndpoint(config.type);
      const response = await client.post(endpoint, request);
      return this.transformResponse(config.type, response.data);
    } catch (error) {
      if (axios.isAxiosError(error)) {
        throw new Error(`LLM API error: ${error.response?.data?.error?.message || error.message}`);
      }
      throw error;
    }
  }

  private streamResponse(
    client: AxiosInstance,
    config: LLMProviderConfig,
    request: any
  ): Observable<string> {
    return new Observable(subscriber => {
      const endpoint = this.getEndpoint(config.type);

      client.post(endpoint, request, {
        responseType: 'stream',
        headers: { 'Accept': 'text/event-stream' }
      })
        .then(response => {
          response.data.on('data', (chunk: Buffer) => {
            const lines = chunk.toString().split('\n').filter(line => line.trim());

            for (const line of lines) {
              if (line.startsWith('data: ')) {
                const data = line.slice(6);
                if (data === '[DONE]') {
                  subscriber.complete();
                  return;
                }

                try {
                  const parsed = JSON.parse(data);
                  const content = this.extractStreamContent(config.type, parsed);
                  if (content) subscriber.next(content);
                } catch (err) {
                  // Skip invalid JSON
                }
              }
            }
          });

          response.data.on('end', () => subscriber.complete());
          response.data.on('error', (err: Error) => subscriber.error(err));
        })
        .catch(err => subscriber.error(err));
    });
  }

  private getEndpoint(providerType: string): string {
    switch (providerType) {
      case 'azure':
        return '/chat/completions';
      case 'bedrock':
        return '/invoke';
      case 'vertex':
        return '/generateContent';
      default:
        return '/v1/chat/completions';
    }
  }

  private transformResponse(providerType: string, data: any): LLMResponse {
    switch (providerType) {
      case 'azure':
      case 'openai':
        return {
          content: data.choices[0].message.content,
          model: data.model,
          usage: {
            promptTokens: data.usage.prompt_tokens,
            completionTokens: data.usage.completion_tokens,
            totalTokens: data.usage.total_tokens
          },
          finishReason: data.choices[0].finish_reason
        };

      case 'bedrock':
        const body = JSON.parse(data.body);
        return {
          content: body.content[0].text,
          model: data.modelId,
          usage: {
            promptTokens: body.usage.input_tokens,
            completionTokens: body.usage.output_tokens,
            totalTokens: body.usage.input_tokens + body.usage.output_tokens
          },
          finishReason: body.stop_reason === 'end_turn' ? 'stop' : body.stop_reason
        };

      case 'vertex':
        return {
          content: data.candidates[0].content.parts[0].text,
          model: data.modelVersion,
          usage: {
            promptTokens: data.usageMetadata.promptTokenCount,
            completionTokens: data.usageMetadata.candidatesTokenCount,
            totalTokens: data.usageMetadata.totalTokenCount
          },
          finishReason: data.candidates[0].finishReason === 'STOP' ? 'stop' : 'length'
        };

      default:
        throw new Error(`Unknown provider type: ${providerType}`);
    }
  }

  private extractStreamContent(providerType: string, data: any): string | null {
    switch (providerType) {
      case 'azure':
      case 'openai':
        return data.choices?.[0]?.delta?.content || null;

      case 'bedrock':
        return data.delta?.text || null;

      case 'vertex':
        return data.candidates?.[0]?.content?.parts?.[0]?.text || null;

      default:
        return null;
    }
  }
}
```

### 4. Response Size Manager (Crash Prevention)

```typescript
// lib/safety/response-size-manager.ts
import { EventEmitter } from 'events';

export interface SizeEstimate {
  estimatedTokens: number;
  confidence: number;
  recommendation: 'proceed' | 'reduce' | 'aggregate' | 'abort';
  suggestedChanges?: Array<{
    parameter: string;
    currentValue: any;
    suggestedValue: any;
    reason: string;
  }>;
}

export class ResponseSizeManager extends EventEmitter {
  private readonly TOKEN_LIMIT = 25000; // Safe limit to prevent crashes
  private readonly CHARS_PER_TOKEN = 4; // Conservative estimate
  private history: Map<string, number[]> = new Map();

  estimateResponseSize(request: {
    service: string;
    method: string;
    path: string;
    queryParams?: Record<string, any>;
    body?: any;
  }): SizeEstimate {
    const estimates = {
      historical: this.getHistoricalEstimate(request),
      parametric: this.getParametricEstimate(request),
      heuristic: this.getHeuristicEstimate(request)
    };

    // Weighted average: historical (50%), parametric (30%), heuristic (20%)
    const estimatedTokens = Math.round(
      (estimates.historical * 0.5) +
      (estimates.parametric * 0.3) +
      (estimates.heuristic * 0.2)
    );

    const confidence = this.calculateConfidence(estimates);

    let recommendation: SizeEstimate['recommendation'];
    const suggestedChanges: SizeEstimate['suggestedChanges'] = [];

    if (estimatedTokens > this.TOKEN_LIMIT * 1.5) {
      recommendation = 'abort';
      suggestedChanges.push({
        parameter: 'approach',
        currentValue: 'search',
        suggestedValue: 'aggregate',
        reason: 'Response likely to exceed safe limits. Use aggregation endpoint instead.'
      });
    } else if (estimatedTokens > this.TOKEN_LIMIT) {
      recommendation = 'reduce';
      suggestedChanges.push(...this.generateOptimizations(request));
    } else if (estimatedTokens > this.TOKEN_LIMIT * 0.8) {
      recommendation = 'reduce';
    } else {
      recommendation = 'proceed';
    }

    return { estimatedTokens, confidence, recommendation, suggestedChanges };
  }

  trackActualSize(request: any, actualTokens: number) {
    const key = this.getRequestKey(request);
    const history = this.history.get(key) || [];
    history.push(actualTokens);

    // Keep only last 10 requests
    if (history.length > 10) history.shift();

    this.history.set(key, history);
    this.emit('size-tracked', { request, actualTokens });
  }

  private getHistoricalEstimate(request: any): number {
    const key = this.getRequestKey(request);
    const history = this.history.get(key);

    if (!history || history.length === 0) {
      return this.TOKEN_LIMIT * 0.5; // Default to 50% of limit
    }

    // Use 90th percentile to be conservative
    const sorted = [...history].sort((a, b) => a - b);
    const index = Math.floor(sorted.length * 0.9);
    return sorted[index];
  }

  private getParametricEstimate(request: any): number {
    let estimate = 100; // Base overhead

    // Check limit parameters
    const limitParams = ['limit', 'pageSize', 'per_page', 'count', 'maxResults'];
    for (const param of limitParams) {
      const value = request.queryParams?.[param] || request.body?.[param];
      if (typeof value === 'number') {
        // Estimate ~200 tokens per item (conservative)
        estimate += value * 200;
      }
    }

    // Check time range (for time-series data)
    const timeRange = this.extractTimeRange(request);
    if (timeRange) {
      const hours = timeRange / 3600000;
      estimate += hours * 1000; // 1000 tokens per hour of data
    }

    // Check if requesting fields/properties
    const fields = request.queryParams?.fields || request.body?.fields;
    if (Array.isArray(fields)) {
      estimate *= Math.min(fields.length / 5, 2); // More fields = more data
    }

    return estimate;
  }

  private getHeuristicEstimate(request: any): number {
    const path = request.path.toLowerCase();

    // Different endpoints have different typical sizes
    if (path.includes('/search') || path.includes('/events')) {
      return 15000; // Search endpoints tend to be large
    } else if (path.includes('/aggregate') || path.includes('/analytics')) {
      return 2000; // Aggregations are smaller
    } else if (path.includes('/list')) {
      return 8000; // Lists are medium
    } else if (path.match(/\/[^/]+\/[0-9a-f-]+$/)) {
      return 500; // Single resource endpoint
    }

    return 5000; // Default
  }

  private calculateConfidence(estimates: Record<string, number>): number {
    const variance = this.calculateVariance(Object.values(estimates));
    const maxEstimate = Math.max(...Object.values(estimates));

    // Lower variance = higher confidence
    const varianceScore = 1 - Math.min(variance / maxEstimate, 1);

    // If we have historical data, boost confidence
    const hasHistory = this.history.size > 0 ? 0.2 : 0;

    return Math.min(varianceScore + hasHistory, 1);
  }

  private calculateVariance(numbers: number[]): number {
    const mean = numbers.reduce((sum, n) => sum + n, 0) / numbers.length;
    const squaredDiffs = numbers.map(n => Math.pow(n - mean, 2));
    return squaredDiffs.reduce((sum, d) => sum + d, 0) / numbers.length;
  }

  private generateOptimizations(request: any): Array<any> {
    const suggestions = [];

    // Reduce limit parameters
    const limitParams = ['limit', 'pageSize', 'per_page', 'count'];
    for (const param of limitParams) {
      const current = request.queryParams?.[param];
      if (current && current > 20) {
        suggestions.push({
          parameter: param,
          currentValue: current,
          suggestedValue: 20,
          reason: 'Reduce page size to prevent large responses'
        });
      }
    }

    // Reduce time range
    const timeRange = this.extractTimeRange(request);
    if (timeRange && timeRange > 3600000) { // > 1 hour
      suggestions.push({
        parameter: 'timeRange',
        currentValue: `${Math.round(timeRange / 3600000)} hours`,
        suggestedValue: '1 hour',
        reason: 'Narrow time range to reduce data volume'
      });
    }

    // Limit fields
    const fields = request.queryParams?.fields || request.body?.fields;
    if (!fields || (Array.isArray(fields) && fields.length > 10)) {
      suggestions.push({
        parameter: 'fields',
        currentValue: 'all fields',
        suggestedValue: 'essential fields only',
        reason: 'Request only necessary fields'
      });
    }

    return suggestions;
  }

  private extractTimeRange(request: any): number | null {
    const from = request.queryParams?.from || request.body?.from ||
                 request.body?.data?.attributes?.from;
    const to = request.queryParams?.to || request.body?.to ||
               request.body?.data?.attributes?.to;

    if (from && to) {
      return Math.abs(Number(to) - Number(from));
    }

    return null;
  }

  private getRequestKey(request: any): string {
    return `${request.service}:${request.method}:${request.path}`;
  }

  getStatistics() {
    const stats = new Map<string, { avg: number; max: number; count: number }>();

    this.history.forEach((sizes, key) => {
      const avg = sizes.reduce((sum, s) => sum + s, 0) / sizes.length;
      const max = Math.max(...sizes);
      stats.set(key, { avg, max, count: sizes.length });
    });

    return stats;
  }
}
```

### 5. Agent Orchestrator with MCP Integration

```typescript
// lib/agents/orchestrator.ts
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { UniversalLLMClient, LLMMessage } from '../llm/universal-client';
import { ResponseSizeManager } from '../safety/response-size-manager';
import { EventEmitter } from 'events';
import { Observable, Subject } from 'rxjs';

export interface AgentConfig {
  name: string;
  systemPrompt: string;
  tools: string[]; // MCP tool names
  maxIterations: number;
}

export interface AgentResult {
  answer: string;
  toolCalls: Array<{
    tool: string;
    input: any;
    output: any;
    tokens: number;
  }>;
  totalTokens: number;
  iterations: number;
}

export class AgentOrchestrator extends EventEmitter {
  private mcpClient: Client;
  private llmClient: UniversalLLMClient;
  private responseSizeManager: ResponseSizeManager;
  private availableTools: Map<string, any> = new Map();

  constructor(
    mcpClient: Client,
    llmClient: UniversalLLMClient,
    responseSizeManager: ResponseSizeManager
  ) {
    super();
    this.mcpClient = mcpClient;
    this.llmClient = llmClient;
    this.responseSizeManager = responseSizeManager;
  }

  async initialize() {
    // List available tools from MCP server
    const toolsResult = await this.mcpClient.listTools();
    toolsResult.tools.forEach(tool => {
      this.availableTools.set(tool.name, tool);
    });
    this.emit('initialized', { toolCount: this.availableTools.size });
  }

  async runAgent(
    agentConfig: AgentConfig,
    userQuery: string,
    providerId: string,
    modelId: string
  ): Promise<Observable<{ type: 'thinking' | 'tool_call' | 'result'; data: any }>> {
    const subject = new Subject<any>();

    // Run asynchronously
    (async () => {
      try {
        const messages: LLMMessage[] = [
          { role: 'system', content: agentConfig.systemPrompt },
          { role: 'user', content: userQuery }
        ];

        let iterations = 0;
        const toolCalls: AgentResult['toolCalls'] = [];
        let totalTokens = 0;

        while (iterations < agentConfig.maxIterations) {
          iterations++;
          subject.next({ type: 'thinking', data: { iteration: iterations } });

          // Call LLM
          const response = await this.llmClient.sendMessage(
            providerId,
            modelId,
            messages,
            { temperature: 0.7, maxTokens: 4096 }
          ) as any;

          totalTokens += response.usage.totalTokens;
          messages.push({ role: 'assistant', content: response.content });

          // Check if response contains tool calls
          const toolCall = this.extractToolCall(response.content);

          if (!toolCall) {
            // No more tool calls, we're done
            subject.next({
              type: 'result',
              data: {
                answer: response.content,
                toolCalls,
                totalTokens,
                iterations
              }
            });
            subject.complete();
            return;
          }

          // Validate tool exists
          if (!this.availableTools.has(toolCall.name)) {
            messages.push({
              role: 'user',
              content: `Error: Tool '${toolCall.name}' not found. Available tools: ${Array.from(this.availableTools.keys()).join(', ')}`
            });
            continue;
          }

          // Check if this tool call might produce large response
          const estimate = this.responseSizeManager.estimateResponseSize({
            service: toolCall.arguments.service,
            method: toolCall.arguments.method,
            path: toolCall.arguments.path,
            queryParams: toolCall.arguments.queryParams,
            body: toolCall.arguments.body
          });

          subject.next({
            type: 'tool_call',
            data: {
              tool: toolCall.name,
              input: toolCall.arguments,
              estimate
            }
          });

          // If response might be too large, optimize or abort
          if (estimate.recommendation === 'abort') {
            messages.push({
              role: 'user',
              content: `⚠️ Warning: This API call would likely crash the application (estimated ${estimate.estimatedTokens} tokens). ${estimate.suggestedChanges?.[0]?.reason || 'Please use a different approach.'}`
            });
            continue;
          } else if (estimate.recommendation === 'reduce') {
            // Auto-apply optimizations
            toolCall.arguments = this.applyOptimizations(
              toolCall.arguments,
              estimate.suggestedChanges || []
            );
          }

          // Execute tool
          try {
            const toolResult = await this.mcpClient.callTool({
              name: toolCall.name,
              arguments: toolCall.arguments
            });

            const resultStr = JSON.stringify(toolResult.content);
            const actualTokens = Math.ceil(resultStr.length / 4);

            // Track actual size for future estimates
            this.responseSizeManager.trackActualSize(toolCall.arguments, actualTokens);

            toolCalls.push({
              tool: toolCall.name,
              input: toolCall.arguments,
              output: toolResult.content,
              tokens: actualTokens
            });

            // Add tool result to conversation
            messages.push({
              role: 'user',
              content: `Tool result from ${toolCall.name}:\n${resultStr}`
            });

            subject.next({
              type: 'tool_call',
              data: {
                tool: toolCall.name,
                success: true,
                actualTokens
              }
            });

          } catch (error) {
            const errorMsg = error instanceof Error ? error.message : String(error);
            messages.push({
              role: 'user',
              content: `Tool execution error: ${errorMsg}`
            });

            subject.next({
              type: 'tool_call',
              data: {
                tool: toolCall.name,
                success: false,
                error: errorMsg
              }
            });
          }
        }

        // Max iterations reached
        subject.next({
          type: 'result',
          data: {
            answer: messages[messages.length - 1].content,
            toolCalls,
            totalTokens,
            iterations,
            warning: 'Max iterations reached'
          }
        });
        subject.complete();

      } catch (error) {
        subject.error(error);
      }
    })();

    return subject.asObservable();
  }

  private extractToolCall(content: string): { name: string; arguments: any } | null {
    // Look for tool call pattern: <tool_use name="tool_name">{"arg": "value"}</tool_use>
    const match = content.match(/<tool_use name="([^"]+)">\s*(\{[\s\S]*?\})\s*<\/tool_use>/);

    if (match) {
      try {
        return {
          name: match[1],
          arguments: JSON.parse(match[2])
        };
      } catch {
        return null;
      }
    }

    // Alternative: JSON tool call format
    const jsonMatch = content.match(/```json\s*(\{[\s\S]*?"tool"[\s\S]*?\})\s*```/);
    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[1]);
        if (parsed.tool && parsed.arguments) {
          return { name: parsed.tool, arguments: parsed.arguments };
        }
      } catch {
        return null;
      }
    }

    return null;
  }

  private applyOptimizations(args: any, changes: any[]): any {
    const optimized = { ...args };

    for (const change of changes) {
      if (change.parameter === 'limit') {
        if (optimized.queryParams) {
          optimized.queryParams.limit = change.suggestedValue;
        }
      } else if (change.parameter === 'fields') {
        // Keep only essential fields
        const essentialFields = ['id', 'name', 'status', 'timestamp'];
        if (optimized.queryParams) {
          optimized.queryParams.fields = essentialFields;
        }
      }
    }

    return optimized;
  }
}
```

### 6. Pre-built Agents

```typescript
// lib/agents/on-call-agent.ts
import { AgentConfig } from './orchestrator';

export const ON_CALL_AGENT: AgentConfig = {
  name: 'On-Call Root Cause Analyzer',
  systemPrompt: `You are an expert SRE on-call engineer analyzing production incidents.

Your goal is to quickly identify the root cause of issues using available monitoring and code tools.

Available MCP tools:
- mcp__omni-api__call_rest_api: Call any API (DataDog, GitHub, etc.)
- mcp__omni-api__search_learned_patterns: Find previously successful API patterns
- mcp__omni-api__interpret_api_response: Understand complex API responses

When investigating:
1. Start with aggregated data (use DataDog aggregate endpoints)
2. Identify error patterns and affected endpoints
3. Check recent deployments (GitHub)
4. Correlate timing of errors with deployments
5. Provide actionable remediation steps

When making API calls:
- Use specific time ranges (last 1-4 hours)
- Request aggregated data, not individual events
- Use facets to group by endpoint, status code, service
- Keep limit parameters low (10-20)

Format tool calls as:
<tool_use name="mcp__omni-api__call_rest_api">
{
  "service": "datadog",
  "method": "POST",
  "path": "/api/v2/spans/analytics/aggregate",
  "body": { /* your request */ }
}
</tool_use>

Be concise and action-oriented. Focus on root cause, not symptoms.`,
  tools: [
    'mcp__omni-api__call_rest_api',
    'mcp__omni-api__search_learned_patterns',
    'mcp__omni-api__interpret_api_response'
  ],
  maxIterations: 8
};

// lib/agents/incident-agent.ts
export const INCIDENT_INVESTIGATION_AGENT: AgentConfig = {
  name: 'ServiceNow Incident Investigator',
  systemPrompt: `You are an incident management specialist investigating ServiceNow incidents.

Your goal is to gather context about incidents from various sources and provide comprehensive analysis.

Available MCP tools:
- mcp__omni-api__call_rest_api: Call any API
- mcp__omni-api__summarize_multi_api_results: Correlate data from multiple sources

Investigation process:
1. Fetch incident details from ServiceNow
2. Get related incidents (same CI, same category)
3. Check affected services in monitoring (DataDog)
4. Review recent changes (GitHub, deployment logs)
5. Identify patterns across incidents
6. Suggest root cause and resolution

Keep API calls efficient:
- Fetch only necessary fields
- Use filters to narrow results
- Aggregate when possible

Provide clear incident summary with:
- Impact assessment
- Timeline of events
- Root cause hypothesis
- Recommended actions`,
  tools: [
    'mcp__omni-api__call_rest_api',
    'mcp__omni-api__summarize_multi_api_results'
  ],
  maxIterations: 10
};

// lib/agents/user-story-agent.ts
export const USER_STORY_AGENT: AgentConfig = {
  name: 'User Story Generator',
  systemPrompt: `You are a technical product manager creating user stories from codebase analysis.

Your goal is to generate well-structured user stories based on existing code patterns and requirements.

Available MCP tools:
- mcp__omni-api__call_rest_api: Access GitHub, Jira, etc.
- mcp__omni-api__search_learned_patterns: Find API patterns

Process:
1. Analyze existing code (via GitHub API)
2. Identify patterns and conventions
3. Extract requirements from comments, docs
4. Generate user stories following team format
5. Add acceptance criteria based on code patterns

User story format:
**As a** [user type]
**I want** [goal]
**So that** [benefit]

**Acceptance Criteria:**
- [ ] Criterion 1
- [ ] Criterion 2

**Technical Notes:**
- Implementation approach
- Related files/components
- Dependencies

Keep stories focused and testable.`,
  tools: [
    'mcp__omni-api__call_rest_api',
    'mcp__omni-api__search_learned_patterns'
  ],
  maxIterations: 6
};
```

### 7. Electron Main Process

```typescript
// electron/main.ts
import { app, BrowserWindow, ipcMain } from 'electron';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { OAuth2Manager } from '../lib/auth/oauth2-manager';
import { UniversalLLMClient } from '../lib/llm/universal-client';
import { ResponseSizeManager } from '../lib/safety/response-size-manager';
import { AgentOrchestrator } from '../lib/agents/orchestrator';
import { ON_CALL_AGENT, INCIDENT_INVESTIGATION_AGENT, USER_STORY_AGENT } from '../lib/agents';
import path from 'path';

let mainWindow: BrowserWindow | null = null;
let mcpClient: Client;
let oauth2Manager: OAuth2Manager;
let llmClient: UniversalLLMClient;
let responseSizeManager: ResponseSizeManager;
let orchestrator: AgentOrchestrator;

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    },
    titleBarStyle: 'hiddenInset',
    title: 'Omni-API Agent'
  });

  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist-react/index.html'));
  }
}

async function initializeMCP() {
  // Start MCP server as subprocess
  const transport = new StdioClientTransport({
    command: 'node',
    args: [path.join(__dirname, '../../dist/index.js')], // Path to omni-api-mcp
    env: process.env
  });

  mcpClient = new Client({
    name: 'omni-agent',
    version: '1.0.0'
  }, {
    capabilities: {}
  });

  await mcpClient.connect(transport);

  // Initialize other services
  oauth2Manager = new OAuth2Manager();
  llmClient = new UniversalLLMClient(oauth2Manager);
  responseSizeManager = new ResponseSizeManager();
  orchestrator = new AgentOrchestrator(mcpClient, llmClient, responseSizeManager);

  await orchestrator.initialize();

  console.log('✅ MCP initialized');
}

app.whenReady().then(async () => {
  await createWindow();
  await initializeMCP();
});

// IPC Handlers

ipcMain.handle('agent:run', async (event, { agent, query, provider, model }) => {
  const agentConfigs = {
    'on-call': ON_CALL_AGENT,
    'incident': INCIDENT_INVESTIGATION_AGENT,
    'user-story': USER_STORY_AGENT
  };

  const config = agentConfigs[agent as keyof typeof agentConfigs];
  if (!config) {
    throw new Error(`Unknown agent: ${agent}`);
  }

  const stream = await orchestrator.runAgent(config, query, provider, model);

  // Stream events to renderer
  stream.subscribe({
    next: (event) => {
      mainWindow?.webContents.send('agent:event', event);
    },
    error: (error) => {
      mainWindow?.webContents.send('agent:error', { error: error.message });
    },
    complete: () => {
      mainWindow?.webContents.send('agent:complete');
    }
  });

  return { started: true };
});

ipcMain.handle('llm:list-providers', async () => {
  return Object.values(PROVIDER_CONFIGS).map(p => ({
    id: p.id,
    name: p.name,
    type: p.type,
    models: p.models
  }));
});

ipcMain.handle('llm:authenticate', async (event, providerId) => {
  const config = PROVIDER_CONFIGS[providerId];
  if (!config) throw new Error(`Unknown provider: ${providerId}`);

  try {
    await oauth2Manager.authenticate(providerId, config);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('mcp:list-tools', async () => {
  const result = await mcpClient.listTools();
  return result.tools;
});

ipcMain.handle('stats:get', async () => {
  return {
    responseSizes: Array.from(responseSizeManager.getStatistics().entries()).map(
      ([key, stats]) => ({ endpoint: key, ...stats })
    )
  };
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('quit', async () => {
  await mcpClient.close();
});
```

### 8. React Frontend

```tsx
// src/App.tsx
import React, { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AgentSelector } from './components/AgentSelector';
import { ChatInterface } from './components/ChatInterface';
import { SettingsPanel } from './components/SettingsPanel';
import { StatsPanel } from './components/StatsPanel';

const queryClient = new QueryClient();

export default function App() {
  const [selectedAgent, setSelectedAgent] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showStats, setShowStats] = useState(false);

  return (
    <QueryClientProvider client={queryClient}>
      <div className="h-screen flex flex-col bg-gray-900 text-white">
        {/* Header */}
        <header className="border-b border-gray-700 px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold">Omni-API Agent</h1>
              <p className="text-sm text-gray-400">Local AI-powered investigation tool</p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setShowStats(!showStats)}
                className="px-4 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg"
              >
                Statistics
              </button>
              <button
                onClick={() => setShowSettings(!showSettings)}
                className="px-4 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg"
              >
                Settings
              </button>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <div className="flex-1 flex overflow-hidden">
          {/* Sidebar */}
          <aside className="w-80 border-r border-gray-700 p-4">
            <AgentSelector
              selected={selectedAgent}
              onSelect={setSelectedAgent}
            />
          </aside>

          {/* Chat Area */}
          <main className="flex-1 flex flex-col">
            {selectedAgent ? (
              <ChatInterface agent={selectedAgent} />
            ) : (
              <div className="flex-1 flex items-center justify-center text-gray-500">
                Select an agent to start
              </div>
            )}
          </main>

          {/* Settings Panel (Overlay) */}
          {showSettings && (
            <SettingsPanel onClose={() => setShowSettings(false)} />
          )}

          {/* Stats Panel (Overlay) */}
          {showStats && (
            <StatsPanel onClose={() => setShowStats(false)} />
          )}
        </div>
      </div>
    </QueryClientProvider>
  );
}

// src/components/ChatInterface.tsx
import React, { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import { useAgentStore } from '../store/agent-store';

interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
  toolCalls?: Array<{ tool: string; input: any; output?: any }>;
}

export function ChatInterface({ agent }: { agent: string }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { provider, model } = useAgentStore();

  useEffect(() => {
    // Listen for agent events
    window.electron.onAgentEvent((event: any) => {
      if (event.type === 'thinking') {
        setMessages(prev => [...prev, {
          role: 'system',
          content: `🤔 Thinking... (iteration ${event.data.iteration})`
        }]);
      } else if (event.type === 'tool_call') {
        if (event.data.estimate) {
          setMessages(prev => [...prev, {
            role: 'system',
            content: `🔧 Calling ${event.data.tool}... (estimated ${event.data.estimate.estimatedTokens} tokens)`
          }]);
        } else if (event.data.success !== undefined) {
          const status = event.data.success ? '✅' : '❌';
          const msg = event.data.success
            ? `${status} ${event.data.tool} completed (${event.data.actualTokens} tokens)`
            : `${status} ${event.data.tool} failed: ${event.data.error}`;
          setMessages(prev => [...prev, { role: 'system', content: msg }]);
        }
      } else if (event.type === 'result') {
        setMessages(prev => [...prev, {
          role: 'assistant',
          content: event.data.answer,
          toolCalls: event.data.toolCalls
        }]);
        setIsRunning(false);
      }
    });

    window.electron.onAgentComplete(() => {
      setIsRunning(false);
    });

    window.electron.onAgentError((error: any) => {
      setMessages(prev => [...prev, {
        role: 'system',
        content: `❌ Error: ${error.error}`
      }]);
      setIsRunning(false);
    });
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isRunning) return;

    const userMessage = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setIsRunning(true);

    try {
      await window.electron.runAgent({
        agent,
        query: userMessage,
        provider,
        model
      });
    } catch (error) {
      setMessages(prev => [...prev, {
        role: 'system',
        content: `❌ Failed to start agent: ${error}`
      }]);
      setIsRunning(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-3xl rounded-lg px-4 py-3 ${
                msg.role === 'user'
                  ? 'bg-blue-600'
                  : msg.role === 'system'
                  ? 'bg-gray-800 text-gray-400 text-sm'
                  : 'bg-gray-800'
              }`}
            >
              <ReactMarkdown className="prose prose-invert prose-sm">
                {msg.content}
              </ReactMarkdown>

              {msg.toolCalls && msg.toolCalls.length > 0 && (
                <details className="mt-3 text-xs">
                  <summary className="cursor-pointer text-gray-400">
                    {msg.toolCalls.length} tool call(s)
                  </summary>
                  <div className="mt-2 space-y-2">
                    {msg.toolCalls.map((call, j) => (
                      <div key={j} className="bg-gray-900 p-2 rounded">
                        <div className="font-mono text-green-400">{call.tool}</div>
                        <pre className="text-gray-500 mt-1 overflow-x-auto">
                          {JSON.stringify(call.input, null, 2)}
                        </pre>
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <form onSubmit={handleSubmit} className="border-t border-gray-700 p-4">
        <div className="flex gap-3">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Ask the ${agent} agent...`}
            disabled={isRunning}
            className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-4 py-3 focus:outline-none focus:border-blue-500 disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={isRunning || !input.trim()}
            className="px-6 py-3 bg-blue-600 hover:bg-blue-700 rounded-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isRunning ? 'Running...' : 'Send'}
          </button>
        </div>
      </form>
    </div>
  );
}

// src/components/SettingsPanel.tsx
import React, { useState, useEffect } from 'react';
import { useAgentStore } from '../store/agent-store';

export function SettingsPanel({ onClose }: { onClose: () => void }) {
  const [providers, setProviders] = useState<any[]>([]);
  const [selectedProvider, setSelectedProvider] = useState('');
  const [selectedModel, setSelectedModel] = useState('');
  const [authenticating, setAuthenticating] = useState(false);
  const [authStatus, setAuthStatus] = useState<Record<string, boolean>>({});

  const { setProvider, setModel } = useAgentStore();

  useEffect(() => {
    loadProviders();
  }, []);

  const loadProviders = async () => {
    const providerList = await window.electron.listLLMProviders();
    setProviders(providerList);
    if (providerList.length > 0) {
      setSelectedProvider(providerList[0].id);
      setSelectedModel(providerList[0].models[0].id);
    }
  };

  const handleAuthenticate = async () => {
    setAuthenticating(true);
    try {
      const result = await window.electron.authenticateLLM(selectedProvider);
      setAuthStatus({ ...authStatus, [selectedProvider]: result.success });
    } catch (error) {
      console.error('Auth failed:', error);
    } finally {
      setAuthenticating(false);
    }
  };

  const handleSave = () => {
    setProvider(selectedProvider);
    setModel(selectedModel);
    onClose();
  };

  const selectedProviderData = providers.find(p => p.id === selectedProvider);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-gray-800 rounded-lg shadow-xl w-full max-w-2xl p-6">
        <h2 className="text-2xl font-bold mb-6">Settings</h2>

        {/* LLM Provider Selection */}
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2">LLM Provider</label>
            <select
              value={selectedProvider}
              onChange={(e) => setSelectedProvider(e.target.value)}
              className="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-2"
            >
              {providers.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.type})
                </option>
              ))}
            </select>
          </div>

          {selectedProviderData && (
            <div>
              <label className="block text-sm font-medium mb-2">Model</label>
              <select
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                className="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-2"
              >
                {selectedProviderData.models.map((m: any) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.maxTokens.toLocaleString()} tokens)
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Authentication */}
          <div className="border-t border-gray-700 pt-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-medium">OAuth2 Authentication</div>
                <div className="text-sm text-gray-400">
                  {authStatus[selectedProvider]
                    ? '✅ Authenticated'
                    : '⚠️ Not authenticated'}
                </div>
              </div>
              <button
                onClick={handleAuthenticate}
                disabled={authenticating}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-50"
              >
                {authenticating ? 'Authenticating...' : 'Authenticate'}
              </button>
            </div>
          </div>

          {/* Environment Variables */}
          <div className="border-t border-gray-700 pt-4">
            <div className="font-medium mb-2">Environment Configuration</div>
            <div className="text-sm text-gray-400 space-y-1">
              <div>Create a <code className="bg-gray-900 px-1">.env</code> file with:</div>
              <pre className="bg-gray-900 p-3 rounded mt-2 text-xs overflow-x-auto">
{`# Azure OpenAI
AZURE_CLIENT_ID=your-client-id
AZURE_CLIENT_SECRET=your-client-secret
AZURE_TENANT_ID=your-tenant-id

# AWS Bedrock
AWS_CLIENT_ID=your-client-id
AWS_CLIENT_SECRET=your-client-secret

# GCP Vertex
GCP_CLIENT_ID=your-client-id
GCP_CLIENT_SECRET=your-client-secret`}
              </pre>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 mt-6">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
```

## Installation & Setup

### Prerequisites
```bash
# Node.js 18+
node --version

# npm or yarn
npm --version
```

### Installation
```bash
# Clone or create project
mkdir omni-agent && cd omni-agent

# Initialize project
npm init -y

# Install dependencies
npm install \
  electron \
  react react-dom \
  @tanstack/react-query \
  zustand \
  tailwindcss \
  @modelcontextprotocol/sdk \
  axios \
  rxjs \
  react-markdown \

# Install dev dependencies
npm install -D \
  @types/react @types/react-dom \
  @types/node \
  typescript \
  vite \
  @vitejs/plugin-react \
  electron-builder \
  concurrently
```

### Configuration

#### package.json
```json
{
  "name": "omni-agent",
  "version": "1.0.0",
  "main": "dist-electron/main.js",
  "scripts": {
    "dev": "concurrently \"vite\" \"tsc -p tsconfig.electron.json --watch\" \"electron .\"",
    "build": "tsc && vite build && tsc -p tsconfig.electron.json",
    "build:mac": "npm run build && electron-builder --mac",
    "build:win": "npm run build && electron-builder --win",
    "build:linux": "npm run build && electron-builder --linux"
  },
  "build": {
    "appId": "com.yourorg.omni-agent",
    "productName": "Omni-API Agent",
    "files": [
      "dist-electron/**/*",
      "dist-react/**/*"
    ],
    "mac": {
      "target": ["dmg", "zip"],
      "category": "public.app-category.developer-tools"
    },
    "win": {
      "target": ["nsis", "portable"]
    },
    "linux": {
      "target": ["AppImage", "deb"]
    }
  }
}
```

#### .env.example
```bash
# LLM Provider Credentials (OAuth2)
AZURE_CLIENT_ID=
AZURE_CLIENT_SECRET=
AZURE_TENANT_ID=

AWS_CLIENT_ID=
AWS_CLIENT_SECRET=

GCP_CLIENT_ID=
GCP_CLIENT_SECRET=

# MCP Server Path
MCP_SERVER_PATH=../omni-api-mcp/dist/index.js
```

### Project Structure
```
omni-agent/
├── electron/
│   ├── main.ts              # Electron main process
│   └── preload.ts           # IPC bridge
├── src/
│   ├── components/
│   │   ├── AgentSelector.tsx
│   │   ├── ChatInterface.tsx
│   │   ├── SettingsPanel.tsx
│   │   └── StatsPanel.tsx
│   ├── store/
│   │   └── agent-store.ts   # Zustand store
│   ├── App.tsx
│   └── main.tsx
├── lib/
│   ├── auth/
│   │   └── oauth2-manager.ts
│   ├── llm/
│   │   └── universal-client.ts
│   ├── safety/
│   │   └── response-size-manager.ts
│   └── agents/
│       ├── orchestrator.ts
│       ├── on-call-agent.ts
│       ├── incident-agent.ts
│       └── user-story-agent.ts
├── config/
│   └── llm-providers.ts
├── .env
├── package.json
└── tsconfig.json
```

## Usage

### Development
```bash
npm run dev
```

### Build for Production
```bash
# macOS
npm run build:mac

# Windows
npm run build:win

# Linux
npm run build:linux
```

### First Run Setup
1. Launch application
2. Click "Settings"
3. Configure `.env` with your org's OAuth2 credentials
4. Select LLM provider (Azure/AWS/GCP)
5. Click "Authenticate"
6. Select an agent (On-Call, Incident, User Story)
7. Start chatting!

## Key Features Summary

✅ **Runs 100% locally** - No cloud dependencies
✅ **Multi-LLM support** - Azure, AWS Bedrock, GCP Vertex
✅ **OAuth2 authentication** - Enterprise-grade security
✅ **Crash prevention** - Response size management
✅ **Reactive UI** - Real-time streaming responses
✅ **MCP integration** - Direct connection to omni-api-mcp
✅ **Pre-built agents** - On-call, incident, user stories
✅ **Desktop app** - Cross-platform (Mac/Win/Linux)
✅ **Configurable** - Provider/model selection via UI
✅ **Efficient** - Automatic request optimization

## Security Considerations

- All credentials stored in `.env` file (local only)
- OAuth2 tokens refreshed automatically
- No data sent to external services (except configured LLM gateway)
- Desktop app = full control over data
- MCP server runs as subprocess (isolated)

## Next Steps

1. **Implement the MVP** - Start with core components
2. **Test with your org's LLM gateway** - Validate OAuth2 flow
3. **Add more agents** - Extend beyond the 3 initial agents
4. **Customize UI** - Match your org's branding
5. **Package for distribution** - Internal app store deployment
