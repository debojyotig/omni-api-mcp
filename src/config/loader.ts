import fs from 'fs/promises';
import path from 'path';
import { config as loadEnv } from 'dotenv';
import { ServiceRegistrySchema } from './schema.js';
import { validateConfig } from './validator.js';
import type {
  ServiceRegistry,
  LoadedConfig,
  ConfigLoadOptions,
  ConfigValidationResult,
} from '../types/config.js';

/**
 * Default configuration path
 */
const DEFAULT_CONFIG_PATH = process.env.CONFIG_PATH || './config/services.json';

/**
 * Loads environment variables from .env file
 * IMPORTANT: debug must be false to prevent stdout pollution in MCP stdio mode
 */
export function loadEnvironmentVariables(envPath?: string): void {
  const result = loadEnv({
    path: envPath,
    debug: false, // Disable debug output - breaks MCP stdio JSON-RPC protocol
  });
  if (result.error) {
    console.warn('Warning: Could not load .env file:', result.error.message);
  }
}

/**
 * Reads and parses a JSON configuration file
 */
async function readConfigFile(configPath: string): Promise<unknown> {
  try {
    const absolutePath = path.resolve(configPath);
    const fileContent = await fs.readFile(absolutePath, 'utf-8');
    return JSON.parse(fileContent);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new Error(`Configuration file not found: ${configPath}`);
    }
    if (error instanceof SyntaxError) {
      throw new Error(`Invalid JSON in configuration file: ${error.message}`);
    }
    throw error;
  }
}

/**
 * Loads and validates the service registry configuration
 */
export async function loadServiceRegistry(
  options: ConfigLoadOptions = {}
): Promise<LoadedConfig> {
  const {
    configPath = DEFAULT_CONFIG_PATH,
    validateEnvVars = true,
    allowPartialLoad = false,
  } = options;

  // Load environment variables first (skip if running in stdio mode)
  // When running as MCP server via stdio, env vars are inherited from parent
  // Loading .env would pollute stdout with debug messages, breaking JSON-RPC protocol
  if (process.stdin.isTTY) {
    loadEnvironmentVariables();
  }

  // Read configuration file
  const rawConfig = await readConfigFile(configPath);

  // Validate configuration
  const validation = validateConfig(rawConfig, { checkEnvVars: validateEnvVars });

  if (!validation.valid) {
    if (!allowPartialLoad) {
      const errorMessages = validation.errors
        ?.map((err) => `  - ${err.path}: ${err.message}`)
        .join('\n');
      throw new Error(
        `Configuration validation failed:\n${errorMessages}`
      );
    }
    // In partial load mode, log warnings but continue
    console.warn('Configuration has validation errors (partial load mode):');
    validation.errors?.forEach((err) => {
      console.warn(`  - ${err.path}: ${err.message}`);
    });
  }

  // Log warnings if any
  if (validation.warnings && validation.warnings.length > 0) {
    console.warn('Configuration warnings:');
    validation.warnings.forEach((warn) => {
      console.warn(`  - ${warn.path}: ${warn.message}`);
    });
  }

  // Parse with Zod schema to get typed result
  const registry = ServiceRegistrySchema.parse(rawConfig);

  // Count enabled services
  const enabledServiceCount = Object.values(registry.services).filter(
    (service) => service.enabled
  ).length;

  return {
    registry,
    metadata: {
      loadedAt: new Date(),
      configPath: path.resolve(configPath),
      serviceCount: Object.keys(registry.services).length,
      enabledServiceCount,
    },
  };
}

/**
 * Validates a configuration file without loading it
 */
export async function validateConfigFile(
  configPath: string,
  checkEnvVars = false
): Promise<ConfigValidationResult> {
  try {
    const rawConfig = await readConfigFile(configPath);
    return validateConfig(rawConfig, { checkEnvVars });
  } catch (error) {
    return {
      valid: false,
      errors: [
        {
          path: 'file',
          message: error instanceof Error ? error.message : 'Unknown error reading file',
        },
      ],
    };
  }
}

/**
 * Gets a specific service configuration by ID
 */
export function getServiceConfig(
  registry: ServiceRegistry,
  serviceId: string
): ServiceRegistry['services'][string] | undefined {
  return registry.services[serviceId];
}

/**
 * Gets all enabled services from the registry
 */
export function getEnabledServices(
  registry: ServiceRegistry
): Array<{ id: string; config: ServiceRegistry['services'][string] }> {
  return Object.entries(registry.services)
    .filter(([_, service]) => service.enabled)
    .map(([id, config]) => ({ id, config }));
}

/**
 * Gets services filtered by tag
 */
export function getServicesByTag(
  registry: ServiceRegistry,
  tag: string
): Array<{ id: string; config: ServiceRegistry['services'][string] }> {
  return Object.entries(registry.services)
    .filter(([_, service]) => service.tags?.includes(tag))
    .map(([id, config]) => ({ id, config }));
}

/**
 * Gets services filtered by type
 */
export function getServicesByType(
  registry: ServiceRegistry,
  type: 'rest' | 'graphql'
): Array<{ id: string; config: ServiceRegistry['services'][string] }> {
  return Object.entries(registry.services)
    .filter(([_, service]) => service.type === type)
    .map(([id, config]) => ({ id, config }));
}

/**
 * Resolves authentication credentials from environment variables
 * Returns the actual values to use for authentication
 */
export function resolveAuthCredentials(
  auth: ServiceRegistry['services'][string]['auth']
): Record<string, string> {
  const credentials: Record<string, string> = {};

  switch (auth.type) {
    case 'bearer':
      credentials.token = auth.token || process.env[auth.tokenEnvVar!] || '';
      break;

    case 'apiKey':
      credentials.apiKey = auth.apiKey || process.env[auth.apiKeyEnvVar!] || '';
      credentials.header = auth.apiKeyHeader || 'X-API-Key';
      if (auth.apiKeyParam) {
        credentials.param = auth.apiKeyParam;
      }
      break;

    case 'basic':
      credentials.username = auth.username || process.env[auth.usernameEnvVar!] || '';
      credentials.password = auth.password || process.env[auth.passwordEnvVar!] || '';
      break;

    case 'oauth2':
      credentials.tokenUrl = auth.tokenUrl;
      credentials.clientId = auth.clientId || process.env[auth.clientIdEnvVar!] || '';
      credentials.clientSecret = auth.clientSecret || process.env[auth.clientSecretEnvVar!] || '';
      if (auth.scope) {
        credentials.scope = auth.scope;
      }
      break;

    case 'custom':
      // Custom auth would be handled by the custom provider
      credentials.provider = auth.customProvider;
      break;
  }

  return credentials;
}
