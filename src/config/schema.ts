import { z } from 'zod';

/**
 * Authentication Configuration Schemas
 */

const BearerAuthSchema = z.object({
  type: z.literal('bearer'),
  token: z.string().optional(),
  tokenEnvVar: z.string().optional(),
}).refine(
  (data) => data.token || data.tokenEnvVar,
  { message: 'Either token or tokenEnvVar must be provided for bearer auth' }
);

const ApiKeyAuthSchema = z.object({
  type: z.literal('apiKey'),
  apiKey: z.string().optional(),
  apiKeyEnvVar: z.string().optional(),
  apiKeyHeader: z.string().optional().default('X-API-Key'),
  apiKeyParam: z.string().optional(), // For query param auth
}).refine(
  (data) => data.apiKey || data.apiKeyEnvVar,
  { message: 'Either apiKey or apiKeyEnvVar must be provided for API key auth' }
);

const BasicAuthSchema = z.object({
  type: z.literal('basic'),
  username: z.string().optional(),
  usernameEnvVar: z.string().optional(),
  password: z.string().optional(),
  passwordEnvVar: z.string().optional(),
}).refine(
  (data) => (data.username || data.usernameEnvVar) && (data.password || data.passwordEnvVar),
  { message: 'Both username and password (or their env vars) must be provided for basic auth' }
);

const OAuth2AuthSchema = z.object({
  type: z.literal('oauth2'),
  tokenUrl: z.string().url(),
  clientId: z.string().optional(),
  clientIdEnvVar: z.string().optional(),
  clientSecret: z.string().optional(),
  clientSecretEnvVar: z.string().optional(),
  scope: z.string().optional(),
}).refine(
  (data) => (data.clientId || data.clientIdEnvVar) && (data.clientSecret || data.clientSecretEnvVar),
  { message: 'Both clientId and clientSecret (or their env vars) must be provided for OAuth2' }
);

const CustomAuthSchema = z.object({
  type: z.literal('custom'),
  customProvider: z.string(),
  customConfig: z.record(z.any()).optional(),
  headers: z.record(z.string()).optional(),
});

export const AuthConfigSchema = z.union([
  BearerAuthSchema,
  ApiKeyAuthSchema,
  BasicAuthSchema,
  OAuth2AuthSchema,
  CustomAuthSchema,
]);

/**
 * Service Configuration Schema
 */

export const ServiceConfigSchema = z.object({
  name: z.string().min(1, 'Service name is required'),
  description: z.string().optional(),
  type: z.enum(['rest', 'graphql']),
  enabled: z.boolean().default(true),

  // Connection details
  baseUrl: z.string().url().optional(), // For REST
  endpoint: z.string().url().optional(), // For GraphQL

  // Authentication
  auth: AuthConfigSchema,

  // Optional metadata
  tags: z.array(z.string()).optional(),
  owner: z.string().optional(),
  documentation: z.string().optional(),

  // Advanced configuration
  timeout: z.number().positive().optional().default(30000), // 30 seconds default
  retries: z.number().int().min(0).max(5).optional().default(3),
  rateLimit: z.object({
    requestsPerSecond: z.number().positive(),
    burst: z.number().positive().optional(),
  }).optional(),
}).refine(
  (data) => {
    // REST services must have baseUrl
    if (data.type === 'rest' && !data.baseUrl) {
      return false;
    }
    // GraphQL services must have endpoint
    if (data.type === 'graphql' && !data.endpoint) {
      return false;
    }
    return true;
  },
  (data) => ({
    message: data.type === 'rest'
      ? 'REST services must have a baseUrl'
      : 'GraphQL services must have an endpoint',
    path: data.type === 'rest' ? ['baseUrl'] : ['endpoint'],
  })
);

/**
 * Service Registry Schema
 */

export const ServiceRegistrySchema = z.object({
  version: z.string().regex(/^\d+\.\d+$/, 'Version must be in format X.Y (e.g., "1.0")'),
  services: z.record(
    z.string().min(1, 'Service ID must not be empty'),
    ServiceConfigSchema
  ).refine(
    (services) => Object.keys(services).length > 0,
    { message: 'At least one service must be configured' }
  ),
});

/**
 * Type exports for runtime validation
 */

export type AuthConfig = z.infer<typeof AuthConfigSchema>;
export type ServiceConfig = z.infer<typeof ServiceConfigSchema>;
export type ServiceRegistry = z.infer<typeof ServiceRegistrySchema>;
