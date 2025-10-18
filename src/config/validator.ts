import { ZodError } from 'zod';
import { ServiceRegistrySchema, ServiceConfigSchema, AuthConfigSchema } from './schema.js';
import type { ServiceRegistry, ServiceConfig, ConfigValidationResult } from '../types/config.js';

/**
 * Validates a complete service registry configuration
 */
export function validateServiceRegistry(config: unknown): ConfigValidationResult {
  try {
    ServiceRegistrySchema.parse(config);
    return {
      valid: true,
    };
  } catch (error) {
    if (error instanceof ZodError) {
      return {
        valid: false,
        errors: error.errors.map((err) => ({
          path: err.path.join('.'),
          message: err.message,
        })),
      };
    }
    return {
      valid: false,
      errors: [
        {
          path: 'root',
          message: error instanceof Error ? error.message : 'Unknown validation error',
        },
      ],
    };
  }
}

/**
 * Validates a single service configuration
 */
export function validateServiceConfig(config: unknown): ConfigValidationResult {
  try {
    ServiceConfigSchema.parse(config);
    return {
      valid: true,
    };
  } catch (error) {
    if (error instanceof ZodError) {
      return {
        valid: false,
        errors: error.errors.map((err) => ({
          path: err.path.join('.'),
          message: err.message,
        })),
      };
    }
    return {
      valid: false,
      errors: [
        {
          path: 'root',
          message: error instanceof Error ? error.message : 'Unknown validation error',
        },
      ],
    };
  }
}

/**
 * Validates environment variables referenced in the configuration
 */
export function validateEnvironmentVariables(registry: ServiceRegistry): ConfigValidationResult {
  const missingEnvVars: string[] = [];
  const warnings: Array<{ path: string; message: string }> = [];

  Object.entries(registry.services).forEach(([serviceId, service]) => {
    const auth = service.auth;

    // Check auth-related environment variables
    switch (auth.type) {
      case 'bearer':
        if (auth.tokenEnvVar && !process.env[auth.tokenEnvVar]) {
          missingEnvVars.push(auth.tokenEnvVar);
        } else if (!auth.token && !auth.tokenEnvVar) {
          warnings.push({
            path: `services.${serviceId}.auth`,
            message: 'No token or tokenEnvVar provided for bearer auth',
          });
        }
        break;

      case 'apiKey':
        if (auth.apiKeyEnvVar && !process.env[auth.apiKeyEnvVar]) {
          missingEnvVars.push(auth.apiKeyEnvVar);
        } else if (!auth.apiKey && !auth.apiKeyEnvVar) {
          warnings.push({
            path: `services.${serviceId}.auth`,
            message: 'No apiKey or apiKeyEnvVar provided for API key auth',
          });
        }
        break;

      case 'basic':
        if (auth.usernameEnvVar && !process.env[auth.usernameEnvVar]) {
          missingEnvVars.push(auth.usernameEnvVar);
        }
        if (auth.passwordEnvVar && !process.env[auth.passwordEnvVar]) {
          missingEnvVars.push(auth.passwordEnvVar);
        }
        break;

      case 'oauth2':
        if (auth.clientIdEnvVar && !process.env[auth.clientIdEnvVar]) {
          missingEnvVars.push(auth.clientIdEnvVar);
        }
        if (auth.clientSecretEnvVar && !process.env[auth.clientSecretEnvVar]) {
          missingEnvVars.push(auth.clientSecretEnvVar);
        }
        break;

      case 'custom':
        // Custom auth validation would be handled by the custom provider
        break;
    }

    // Warn about disabled services
    if (!service.enabled) {
      warnings.push({
        path: `services.${serviceId}`,
        message: `Service "${service.name}" is disabled`,
      });
    }
  });

  if (missingEnvVars.length > 0) {
    return {
      valid: false,
      errors: missingEnvVars.map((envVar) => ({
        path: 'environment',
        message: `Missing required environment variable: ${envVar}`,
      })),
      warnings: warnings.length > 0 ? warnings : undefined,
    };
  }

  return {
    valid: true,
    warnings: warnings.length > 0 ? warnings : undefined,
  };
}

/**
 * Validates the entire configuration including environment variables
 */
export function validateConfig(
  config: unknown,
  options: { checkEnvVars?: boolean } = {}
): ConfigValidationResult {
  // First validate the schema
  const schemaValidation = validateServiceRegistry(config);
  if (!schemaValidation.valid) {
    return schemaValidation;
  }

  // Then validate environment variables if requested
  if (options.checkEnvVars) {
    const envValidation = validateEnvironmentVariables(config as ServiceRegistry);
    if (!envValidation.valid) {
      return {
        valid: false,
        errors: envValidation.errors,
        warnings: [
          ...(schemaValidation.warnings || []),
          ...(envValidation.warnings || []),
        ],
      };
    }

    return {
      valid: true,
      warnings: [
        ...(schemaValidation.warnings || []),
        ...(envValidation.warnings || []),
      ],
    };
  }

  return schemaValidation;
}

/**
 * Type guard to check if config is valid ServiceRegistry
 */
export function isValidServiceRegistry(config: unknown): config is ServiceRegistry {
  return validateServiceRegistry(config).valid;
}

/**
 * Type guard to check if config is valid ServiceConfig
 */
export function isValidServiceConfig(config: unknown): config is ServiceConfig {
  return validateServiceConfig(config).valid;
}
