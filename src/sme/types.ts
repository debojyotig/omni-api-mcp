/**
 * TypeScript interfaces for SME (Service Matter Expert) knowledge base structures
 *
 * These types match the YAML/JSON knowledge base files in the knowledge/ directory
 */

// ============================================================================
// Service Metadata Types
// ============================================================================

export interface HeaderConfig {
  name: string;
  description: string;
  env_var?: string;
  where_to_find?: string;
  default?: string;
}

export interface AuthenticationConfig {
  type: 'headers' | 'bearer' | 'basic' | 'oauth2';
  description?: string;
  required: HeaderConfig[];
  optional?: HeaderConfig[];
}

export interface RateLimitConfig {
  default_limit: number;
  window: number;
  unit: string;
  headers: {
    limit: string;
    remaining: string;
    reset: string;
  };
  best_practices?: string[];
}

export interface CommonError {
  code: number;
  name: string;
  description: string;
  action?: string;
}

export interface ServiceMetadata {
  id: string;
  name: string;
  description: string;
  documentation: string;
  provider?: string;
  versions: string[];
  authentication: AuthenticationConfig;
  rate_limiting: RateLimitConfig;
  base_urls?: Record<string, string>;
  default_region?: string;
  categories?: string[];
  data_retention?: Record<string, string>;
  tagging_best_practices?: {
    recommended_tags?: string[];
    avoid_high_cardinality?: string[];
    tag_format?: {
      syntax: string;
      example: string;
      case_sensitive: boolean;
    };
  };
  common_errors?: CommonError[];
}

// ============================================================================
// Endpoint Types
// ============================================================================

export interface ParameterDefinition {
  name: string;
  type: string;
  required: boolean;
  description: string;
}

export interface ParameterSpec {
  query?: ParameterDefinition[];
  path?: ParameterDefinition[];
  body?: {
    required: boolean;
    content_type?: string;
    schema?: string; // Reference to schema file
  };
}

export interface EndpointExample {
  name?: string;
  description?: string;
  query_params?: Record<string, any>;
  body?: any;
}

export interface EndpointSpec {
  id: string;
  version: string;
  method: string;
  path: string;
  category: string;
  description: string;
  permissions?: string[];
  parameters?: ParameterSpec;
  request_example?: EndpointExample;
  response?: {
    status: number;
    description: string;
  };
  rate_limit?: {
    limit: number;
    window: number;
  };
  notes?: string[];
  data_sources?: string[];
}

// ============================================================================
// Query Language Types
// ============================================================================

export interface FunctionSpec {
  name: string;
  description: string;
  example: string;
}

export interface OperatorSpec {
  operator: string;
  name?: string;
  description: string;
  example?: string;
  syntax?: string;
  functional?: boolean;
}

export interface WildcardSpec {
  pattern: string;
  description: string;
  position?: string[];
  examples: Array<{
    pattern: string;
    matches?: string[];
    does_not_match?: string[];
    description?: string;
  }>;
}

export interface ReservedAttribute {
  name: string;
  description: string;
  requires_prefix: boolean;
  example: string;
  type?: string;
  values?: string[];
}

export interface CustomAttribute {
  attribute: string;
  description: string;
  type: string;
}

export interface TagFilteringRules {
  syntax: string;
  description?: string;
  basic_operators?: OperatorSpec[];
  wildcards?: WildcardSpec[];
  grouping?: {
    enabled: boolean;
    syntax: string;
    example: string;
  };
  special_cases?: Array<{
    case: string;
    syntax: string;
    description: string;
  }>;
}

export interface QueryLanguage {
  name: string;
  description: string;
  documentation?: string;
  basic_syntax?: {
    format: string;
    example: string;
  };
  aggregation_functions?: FunctionSpec[];
  tag_filtering?: TagFilteringRules;
  comparison_operators?: OperatorSpec[];
  boolean_operators?: OperatorSpec[];
  arithmetic_operations?: OperatorSpec[];
  reserved_attributes?: ReservedAttribute[];
  custom_attributes?: {
    prefix: string;
    description: string;
    examples: CustomAttribute[];
  };
  time_expressions?: {
    relative?: string[];
    absolute?: {
      format: string;
      example: number;
    };
  };
  constraints?: string[];
}

// ============================================================================
// Filter Pattern Types
// ============================================================================

export interface FilterExample {
  query: string;
  description: string;
  use_case?: string;
}

export interface FilterPattern {
  category: string;
  description: string;
  syntax: string;
  applies_to?: string[];
  examples: FilterExample[];
}

// ============================================================================
// Use Case Types
// ============================================================================

export interface UseCase {
  id: string;
  name: string;
  category: string;
  description: string;
  difficulty?: string;
  scenario?: string;
  endpoints: string[];
  query?: {
    service?: string;
    environment?: string;
    filter?: string;
    timeframe?: string;
  };
  complete_request?: {
    method: string;
    url: string;
    headers: Record<string, string>;
    body: any;
  };
  expected_insights?: string[];
  alerting_suggestion?: {
    condition: string;
    action: string;
  };
  best_practices?: string[];
  common_pitfalls?: string[];
}

// ============================================================================
// Complete Knowledge Base Type
// ============================================================================

export interface KnowledgeBase {
  service: ServiceMetadata;
  endpoints: EndpointSpec[];
  queryLanguages: Record<string, QueryLanguage>;
  filterPatterns: Record<string, FilterPattern>;
  useCases: UseCase[];
  schemas: Record<string, any>;
}

// ============================================================================
// Loader Configuration
// ============================================================================

export interface KnowledgeBaseConfig {
  serviceId: string;
  path: string;
}

export interface LoaderOptions {
  cache?: boolean;
  validate?: boolean;
}

// ============================================================================
// Query Parsing Types
// ============================================================================

export interface TagFilter {
  key: string;
  value: string;
  operator?: 'AND' | 'OR' | 'NOT' | 'IN' | 'NOT IN';
}

export interface ParsedMetricsQuery {
  aggregation: string | null;
  metric: string | null;
  tagFilters: TagFilter[];
  rollup?: {
    method: string;
    time: number;
  };
  arithmetic?: string;
  rawQuery: string;
}

export interface ParsedAttribute {
  name: string;
  operator: ':' | ':>' | ':<' | ':>=' | ':<=' | ':!=';
  value: string;
  isCustom: boolean; // true if prefixed with @
}

export interface ParsedApmQuery {
  attributes: ParsedAttribute[];
  booleanOperators: Array<'AND' | 'OR' | 'NOT'>;
  rawQuery: string;
}

export interface Token {
  type: 'aggregation' | 'metric' | 'tag' | 'attribute' | 'operator' | 'value' | 'separator';
  value: string;
  position: number;
}

// ============================================================================
// Validation Types
// ============================================================================

export interface ValidationError {
  field: string;
  error: string;
  suggestion: string;
  correctedValue?: string;
  severity: 'critical' | 'warning' | 'info';
  position?: number;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationError[];
  correctedQuery?: string;
  queryType?: 'metrics' | 'apm' | 'logs';
}

export interface ValidationContext {
  knowledgeBase: KnowledgeBase;
  queryType: 'metrics' | 'apm' | 'logs';
  strict?: boolean;
}

// ============================================================================
// Query Suggestion Types
// ============================================================================

export interface QuerySuggestion {
  rank: number;
  query: string;
  explanation: string;
  filters_used: FilterMatch[];
  endpoint: string;
  example_request?: any;
  confidence: number;
  use_case_id?: string;
}

export interface FilterMatch {
  name: string;
  pattern: FilterPattern;
  score: number;
  reason?: string;
}

export interface UseCaseMatch {
  useCase: UseCase;
  score: number;
  matchedKeywords: string[];
}

export interface SuggestionOptions {
  category?: string;
  maxSuggestions?: number;
  minConfidence?: number;
  includeExamples?: boolean;
}

export interface QueryExplanation {
  explanation: string;
  filters: Array<{
    type: string;
    name?: string;
    value?: string;
    operator?: string;
  }>;
  scope: string;
  estimated_volume?: string;
  warnings?: string[];
}

export interface IntentAnalysis {
  keywords: string[];
  category?: string;
  entities: Array<{
    type: string;
    value: string;
  }>;
  queryType: 'metrics' | 'apm' | 'logs';
}
