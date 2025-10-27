/**
 * KnowledgeBaseLoader
 *
 * Loads and caches service knowledge bases from YAML/JSON files
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import * as yaml from 'js-yaml';
import {
  KnowledgeBase,
  ServiceMetadata,
  EndpointSpec,
  QueryLanguage,
  FilterPattern,
  UseCase,
  LoaderOptions,
} from './types.js';

export class KnowledgeBaseLoader {
  private cache: Map<string, KnowledgeBase>;
  private knowledgeBasePath: string;

  constructor(knowledgeBasePath: string = './knowledge') {
    this.cache = new Map();
    this.knowledgeBasePath = knowledgeBasePath;
  }

  /**
   * Load a service knowledge base by ID
   * @param serviceId - The service identifier (e.g., 'datadog')
   * @param options - Loader options
   * @returns Complete knowledge base for the service
   */
  async loadService(
    serviceId: string,
    options?: LoaderOptions
  ): Promise<KnowledgeBase> {
    // Check cache first
    if (this.cache.has(serviceId) && options?.cache !== false) {
      return this.cache.get(serviceId)!;
    }

    const servicePath = path.join(this.knowledgeBasePath, serviceId);

    try {
      // Load all knowledge base files
      const [
        service,
        endpoints,
        queryLanguages,
        filterPatterns,
        useCases,
        schemas,
      ] = await Promise.all([
        this.loadServiceMetadata(servicePath),
        this.loadEndpoints(servicePath),
        this.loadQueryLanguages(servicePath),
        this.loadFilterPatterns(servicePath),
        this.loadUseCases(servicePath),
        this.loadSchemas(servicePath),
      ]);

      const knowledgeBase: KnowledgeBase = {
        service,
        endpoints,
        queryLanguages,
        filterPatterns,
        useCases,
        schemas,
      };

      // Validate if requested
      if (options?.validate !== false) {
        this.validateKnowledgeBase(knowledgeBase);
      }

      // Cache the result
      this.cache.set(serviceId, knowledgeBase);

      return knowledgeBase;
    } catch (error: any) {
      throw new Error(
        `Failed to load knowledge base for service '${serviceId}': ${error.message}`
      );
    }
  }

  /**
   * Load service metadata from service.yaml
   */
  private async loadServiceMetadata(
    servicePath: string
  ): Promise<ServiceMetadata> {
    const filePath = path.join(servicePath, 'service.yaml');
    const data = await this.loadYaml(filePath);

    if (!data.service) {
      throw new Error(
        `Invalid service.yaml: missing 'service' root key in ${filePath}`
      );
    }

    return data.service as ServiceMetadata;
  }

  /**
   * Load endpoints from endpoints.yaml
   */
  private async loadEndpoints(servicePath: string): Promise<EndpointSpec[]> {
    const filePath = path.join(servicePath, 'endpoints.yaml');
    const data = await this.loadYaml(filePath);

    if (!data.endpoints || !Array.isArray(data.endpoints)) {
      throw new Error(
        `Invalid endpoints.yaml: missing or invalid 'endpoints' array in ${filePath}`
      );
    }

    return data.endpoints as EndpointSpec[];
  }

  /**
   * Load query languages from query-syntax.yaml
   */
  private async loadQueryLanguages(
    servicePath: string
  ): Promise<Record<string, QueryLanguage>> {
    const filePath = path.join(servicePath, 'query-syntax.yaml');
    const data = await this.loadYaml(filePath);

    if (!data.query_languages) {
      throw new Error(
        `Invalid query-syntax.yaml: missing 'query_languages' in ${filePath}`
      );
    }

    return data.query_languages as Record<string, QueryLanguage>;
  }

  /**
   * Load filter patterns from filters.yaml
   */
  private async loadFilterPatterns(
    servicePath: string
  ): Promise<Record<string, FilterPattern>> {
    const filePath = path.join(servicePath, 'filters.yaml');
    const data = await this.loadYaml(filePath);

    if (!data.filter_patterns) {
      throw new Error(
        `Invalid filters.yaml: missing 'filter_patterns' in ${filePath}`
      );
    }

    return data.filter_patterns as Record<string, FilterPattern>;
  }

  /**
   * Load use cases from examples.yaml
   */
  private async loadUseCases(servicePath: string): Promise<UseCase[]> {
    const filePath = path.join(servicePath, 'examples.yaml');
    const data = await this.loadYaml(filePath);

    if (!data.use_cases || !Array.isArray(data.use_cases)) {
      throw new Error(
        `Invalid examples.yaml: missing or invalid 'use_cases' array in ${filePath}`
      );
    }

    return data.use_cases as UseCase[];
  }

  /**
   * Load JSON schemas from schemas/ directory
   */
  private async loadSchemas(
    servicePath: string
  ): Promise<Record<string, any>> {
    const schemasPath = path.join(servicePath, 'schemas');
    const schemas: Record<string, any> = {};

    try {
      const files = await fs.readdir(schemasPath);

      // Load all JSON schema files
      await Promise.all(
        files
          .filter((file) => file.endsWith('.json'))
          .map(async (file) => {
            const schemaName = file.replace('.json', '');
            const filePath = path.join(schemasPath, file);
            schemas[schemaName] = await this.loadJson(filePath);
          })
      );

      return schemas;
    } catch (error: any) {
      // Schemas directory is optional
      if (error.code === 'ENOENT') {
        return {};
      }
      throw error;
    }
  }

  /**
   * Load and parse a YAML file
   */
  private async loadYaml(filePath: string): Promise<any> {
    try {
      const content = await fs.readFile(filePath, 'utf-8');
      const data = yaml.load(content);

      if (!data) {
        throw new Error(`Empty or invalid YAML file: ${filePath}`);
      }

      return data;
    } catch (error: any) {
      if (error.code === 'ENOENT') {
        throw new Error(
          `Knowledge base file not found: ${filePath}. ` +
            `Please ensure the service knowledge base is properly configured.`
        );
      }
      throw new Error(`Failed to parse YAML file ${filePath}: ${error.message}`);
    }
  }

  /**
   * Load and parse a JSON file
   */
  private async loadJson(filePath: string): Promise<any> {
    try {
      const content = await fs.readFile(filePath, 'utf-8');
      return JSON.parse(content);
    } catch (error: any) {
      if (error.code === 'ENOENT') {
        throw new Error(`JSON file not found: ${filePath}`);
      }
      throw new Error(`Failed to parse JSON file ${filePath}: ${error.message}`);
    }
  }

  /**
   * Validate knowledge base structure
   */
  private validateKnowledgeBase(kb: KnowledgeBase): void {
    // Validate service metadata
    if (!kb.service.id || !kb.service.name) {
      throw new Error(
        'Invalid knowledge base: service must have id and name'
      );
    }

    if (!kb.service.description || !kb.service.documentation) {
      throw new Error(
        'Invalid knowledge base: service must have description and documentation'
      );
    }

    if (!Array.isArray(kb.service.versions) || kb.service.versions.length === 0) {
      throw new Error(
        'Invalid knowledge base: service must have at least one version'
      );
    }

    if (!kb.service.authentication || !kb.service.rate_limiting) {
      throw new Error(
        'Invalid knowledge base: service must have authentication and rate_limiting config'
      );
    }

    // Validate endpoints
    if (!Array.isArray(kb.endpoints)) {
      throw new Error('Invalid knowledge base: endpoints must be an array');
    }

    // Validate query languages
    if (typeof kb.queryLanguages !== 'object') {
      throw new Error('Invalid knowledge base: queryLanguages must be an object');
    }

    // Validate filter patterns
    if (typeof kb.filterPatterns !== 'object') {
      throw new Error('Invalid knowledge base: filterPatterns must be an object');
    }

    // Validate use cases
    if (!Array.isArray(kb.useCases)) {
      throw new Error('Invalid knowledge base: useCases must be an array');
    }
  }

  /**
   * Clear the knowledge base cache
   */
  clearCache(): void {
    this.cache.clear();
  }

  /**
   * Check if a service is already cached
   */
  isCached(serviceId: string): boolean {
    return this.cache.has(serviceId);
  }

  /**
   * Get list of loaded service IDs
   */
  getLoadedServices(): string[] {
    return Array.from(this.cache.keys());
  }
}
