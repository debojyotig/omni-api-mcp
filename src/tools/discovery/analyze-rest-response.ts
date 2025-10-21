/**
 * MCP Tool: analyze_rest_response
 *
 * Analyzes REST API responses to infer structure, identify patterns (pagination, HAL links),
 * and suggest related endpoints for further exploration.
 */

import { z } from 'zod';
import type { ToolDefinition } from '../registry.js';

// Input schema for the tool
export const AnalyzeRestResponseInputSchema = z.object({
  service: z.string()
    .min(1)
    .describe('Service identifier from registry'),
  response: z.any()
    .describe('The response data to analyze'),
  endpoint: z.string()
    .min(1)
    .describe('The endpoint that returned this response'),
});

export type AnalyzeRestResponseInput = z.infer<typeof AnalyzeRestResponseInputSchema>;

// Pattern types
export interface PaginationPattern {
  type: 'page-based' | 'offset-based' | 'cursor-based' | 'unknown';
  keys: string[];
}

export interface Link {
  rel: string;
  href: string;
}

export interface ResponsePatterns {
  pagination?: PaginationPattern;
  links?: Link[];
  embedded?: string[];
}

// Structure information
export interface ResponseStructure {
  type: 'object' | 'array';
  schema: any; // JSON Schema
  depth: number;
  totalFields: number;
  itemCount?: number; // For arrays
}

// Complete analysis result
export interface AnalysisResult {
  structure: ResponseStructure;
  patterns: ResponsePatterns;
  relatedEndpoints: string[];
  suggestions: string[];
}

/**
 * Analyzes a REST API response
 */
export async function analyzeRestResponse(
  input: AnalyzeRestResponseInput
): Promise<AnalysisResult> {
  const { response, endpoint } = input;

  // Analyze structure
  const structure = analyzeStructure(response);

  // Detect patterns
  const patterns = detectPatterns(response);

  // Extract related endpoints
  const relatedEndpoints = extractRelatedEndpoints(response, endpoint);

  // Generate suggestions
  const suggestions = generateSuggestions(response, endpoint, patterns);

  return {
    structure,
    patterns,
    relatedEndpoints,
    suggestions,
  };
}

/**
 * Analyzes the structure of a response
 */
function analyzeStructure(data: any): ResponseStructure {
  const isArray = Array.isArray(data);
  const type = isArray ? 'array' : 'object';

  // For arrays, analyze the first item
  const dataToAnalyze = isArray && data.length > 0 ? data[0] : data;

  // Generate JSON schema
  const schema = generateJsonSchema(dataToAnalyze);

  // Calculate depth and field count
  const { depth, totalFields } = calculateStructureMetrics(dataToAnalyze);

  const structure: ResponseStructure = {
    type,
    schema: isArray ? {
      type: 'array',
      items: schema,
    } : schema,
    depth,
    totalFields,
  };

  if (isArray) {
    structure.itemCount = data.length;
  }

  return structure;
}

/**
 * Generates a JSON schema from data
 */
function generateJsonSchema(data: any): any {
  if (data === null) {
    return { type: 'null' };
  }

  if (Array.isArray(data)) {
    return {
      type: 'array',
      items: data.length > 0 ? generateJsonSchema(data[0]) : { type: 'any' },
    };
  }

  const jsType = typeof data;

  if (jsType === 'object') {
    const properties: any = {};

    for (const [key, value] of Object.entries(data)) {
      properties[key] = generateJsonSchema(value);
    }

    return {
      type: 'object',
      properties,
    };
  }

  // Primitive types
  if (jsType === 'number') {
    return Number.isInteger(data) ? { type: 'integer' } : { type: 'number' };
  }

  if (jsType === 'boolean') {
    return { type: 'boolean' };
  }

  if (jsType === 'string') {
    // Check if it looks like a date
    if (/^\d{4}-\d{2}-\d{2}/.test(data)) {
      return { type: 'string', format: 'date-time' };
    }
    return { type: 'string' };
  }

  return { type: jsType };
}

/**
 * Calculates depth and total field count
 */
function calculateStructureMetrics(data: any, currentDepth = 0): { depth: number; totalFields: number } {
  if (data === null || typeof data !== 'object') {
    return { depth: currentDepth, totalFields: 1 };
  }

  if (Array.isArray(data)) {
    if (data.length === 0) {
      return { depth: currentDepth, totalFields: 0 };
    }
    // Analyze first item
    return calculateStructureMetrics(data[0], currentDepth);
  }

  let maxDepth = currentDepth;
  let totalFields = 0;

  for (const value of Object.values(data)) {
    totalFields++;

    if (value !== null && typeof value === 'object') {
      const metrics = calculateStructureMetrics(value, currentDepth + 1);
      maxDepth = Math.max(maxDepth, metrics.depth);
      totalFields += metrics.totalFields;
    }
  }

  return { depth: maxDepth, totalFields };
}

/**
 * Detects common API patterns
 */
function detectPatterns(data: any): ResponsePatterns {
  const patterns: ResponsePatterns = {};

  // Skip pattern detection for arrays
  if (Array.isArray(data)) {
    return patterns;
  }

  // Detect pagination
  const pagination = detectPagination(data);
  if (pagination) {
    patterns.pagination = pagination;
  }

  // Detect HAL links
  const links = detectHALLinks(data);
  if (links.length > 0) {
    patterns.links = links;
  }

  // Detect embedded resources
  const embedded = detectEmbeddedResources(data);
  if (embedded.length > 0) {
    patterns.embedded = embedded;
  }

  return patterns;
}

/**
 * Detects pagination patterns
 */
function detectPagination(data: any): PaginationPattern | undefined {
  if (typeof data !== 'object' || data === null) {
    return undefined;
  }

  const keys = Object.keys(data);
  const keySet = new Set(keys.map(k => k.toLowerCase()));

  // Check for offset-based first (more specific indicators)
  const hasOffset = keySet.has('offset') || keySet.has('skip');
  const hasLimit = keySet.has('limit');
  const hasTotal = keySet.has('total') || keySet.has('totalcount');

  if (hasOffset && (hasLimit || hasTotal)) {
    const offsetKeys = keys.filter(k =>
      /^(offset|skip)$/i.test(k) ||
      /^(limit|count)$/i.test(k) ||
      /^(total|totalCount)$/i.test(k)
    );

    return {
      type: 'offset-based',
      keys: offsetKeys,
    };
  }

  // Page-based pagination (page, pageSize, totalPages, etc.)
  const hasPage = keySet.has('page') || keySet.has('currentpage') || keySet.has('pagenumber');
  const hasPageSize = keySet.has('pagesize') || keySet.has('perpage');
  const hasTotalPages = keySet.has('totalpages');

  if (hasPage && (hasPageSize || hasTotalPages || hasTotal)) {
    const pageKeys = keys.filter(k =>
      /^(page|currentPage|pageNumber)$/i.test(k) ||
      /^(pageSize|perPage|limit)$/i.test(k) ||
      /^(totalPages|total|totalCount)$/i.test(k)
    );

    return {
      type: 'page-based',
      keys: pageKeys,
    };
  }

  // Cursor-based pagination (cursor, next, prev)
  const cursorKeys = keys.filter(k =>
    /^(cursor|nextCursor|previousCursor)$/i.test(k) ||
    /^(next|prev|previous)$/i.test(k)
  );

  if (cursorKeys.length >= 1) {
    return {
      type: 'cursor-based',
      keys: cursorKeys,
    };
  }

  return undefined;
}

/**
 * Detects HAL (Hypertext Application Language) links
 */
function detectHALLinks(data: any): Link[] {
  if (typeof data !== 'object' || data === null) {
    return [];
  }

  // Check for _links key (HAL standard)
  if ('_links' in data && typeof data._links === 'object') {
    const links: Link[] = [];

    for (const [rel, linkData] of Object.entries(data._links)) {
      if (typeof linkData === 'object' && linkData !== null && 'href' in linkData) {
        links.push({
          rel,
          href: (linkData as any).href,
        });
      }
    }

    return links;
  }

  // Check for links key (common alternative)
  if ('links' in data && Array.isArray(data.links)) {
    return data.links
      .filter((link: any) =>
        typeof link === 'object' &&
        link !== null &&
        'rel' in link &&
        'href' in link
      )
      .map((link: any) => ({
        rel: link.rel,
        href: link.href,
      }));
  }

  return [];
}

/**
 * Detects embedded resources
 */
function detectEmbeddedResources(data: any): string[] {
  if (typeof data !== 'object' || data === null) {
    return [];
  }

  const embedded: string[] = [];

  // Check for _embedded key (HAL standard)
  if ('_embedded' in data && typeof data._embedded === 'object') {
    embedded.push(...Object.keys(data._embedded));
  }

  return embedded;
}

/**
 * Extracts related endpoints from response data
 */
function extractRelatedEndpoints(data: any, currentEndpoint: string): string[] {
  const endpoints: Set<string> = new Set();

  // Extract from HAL links
  const links = detectHALLinks(data);
  for (const link of links) {
    if (link.href && link.rel !== 'self') {
      endpoints.add(link.href);
    }
  }

  // Extract ID-based endpoints from nested objects/arrays
  extractIdsFromData(data, currentEndpoint, endpoints);

  return Array.from(endpoints);
}

/**
 * Recursively extracts potential endpoints based on IDs in the data
 */
function extractIdsFromData(data: any, baseEndpoint: string, endpoints: Set<string>, depth = 0): void {
  // Limit recursion depth
  if (depth > 3) {
    return;
  }

  if (Array.isArray(data)) {
    for (const item of data.slice(0, 5)) { // Limit to first 5 items
      extractIdsFromData(item, baseEndpoint, endpoints, depth + 1);
    }
    return;
  }

  if (typeof data !== 'object' || data === null) {
    return;
  }

  // Look for ID fields and construct potential endpoints
  for (const [key, value] of Object.entries(data)) {
    if (typeof value === 'string' || typeof value === 'number') {
      // Check if this looks like an ID field
      if (/^(id|.*Id|.*_id)$/i.test(key) && value) {
        // Try to construct endpoint from ID
        const resourceName = key.replace(/Id$|_id$/i, '').toLowerCase();
        if (resourceName && resourceName !== 'id') {
          // Try common patterns
          const patterns = [
            `/${resourceName}s/${value}`,
            `/${resourceName}/${value}`,
            `/api/${resourceName}s/${value}`,
            `/api/${resourceName}/${value}`,
            `/api/v1/${resourceName}s/${value}`,
            `/api/v1/${resourceName}/${value}`,
          ];

          for (const pattern of patterns) {
            if (!baseEndpoint.includes(pattern)) {
              endpoints.add(pattern);
            }
          }
        }
      }
    } else if (Array.isArray(value)) {
      // For arrays, try to infer resource name from parent key
      const arrayResourceName = key.replace(/s$/, '').toLowerCase(); // Remove plural 's'

      // Process array items and try to extract IDs
      for (const item of value.slice(0, 5)) {
        if (typeof item === 'object' && item !== null && 'id' in item) {
          const id = item.id;
          if (id) {
            // Try common patterns with the inferred resource name
            const patterns = [
              `/${key}/${id}`,
              `/${arrayResourceName}/${id}`,
              `/api/${key}/${id}`,
              `/api/${arrayResourceName}/${id}`,
              `/api/v1/${key}/${id}`,
              `/api/v1/${arrayResourceName}/${id}`,
            ];

            for (const pattern of patterns) {
              if (!baseEndpoint.includes(pattern)) {
                endpoints.add(pattern);
              }
            }
          }
        }

        // Also recurse to find other ID fields
        extractIdsFromData(item, baseEndpoint, endpoints, depth + 1);
      }
    } else if (typeof value === 'object') {
      // Recurse into nested objects
      extractIdsFromData(value, baseEndpoint, endpoints, depth + 1);
    }
  }
}

/**
 * Generates suggestions for the LLM
 */
function generateSuggestions(data: any, endpoint: string, patterns: ResponsePatterns): string[] {
  const suggestions: string[] = [];

  // Suggest based on pagination
  if (patterns.pagination) {
    const { type, keys } = patterns.pagination;
    if (type === 'page-based') {
      suggestions.push(`This response uses page-based pagination. Keys: ${keys.join(', ')}`);
      suggestions.push(`To get the next page, increment the page number parameter`);
    } else if (type === 'offset-based') {
      suggestions.push(`This response uses offset-based pagination. Keys: ${keys.join(', ')}`);
      suggestions.push(`To get more results, increase the offset parameter by the limit value`);
    } else if (type === 'cursor-based') {
      suggestions.push(`This response uses cursor-based pagination. Keys: ${keys.join(', ')}`);
      suggestions.push(`Use the cursor/next value to fetch the next page of results`);
    }
  }

  // Suggest based on HAL links
  if (patterns.links && patterns.links.length > 0) {
    suggestions.push(`API uses HAL (Hypertext Application Language) with _links`);
    const nonSelfLinks = patterns.links.filter(l => l.rel !== 'self');
    if (nonSelfLinks.length > 0) {
      const rels = nonSelfLinks.map(l => l.rel).join(', ');
      suggestions.push(`Follow these links for related resources: ${rels}`);
    }
  }

  // Suggest based on embedded resources
  if (patterns.embedded && patterns.embedded.length > 0) {
    suggestions.push(`Response includes embedded resources: ${patterns.embedded.join(', ')}`);
    suggestions.push(`Access embedded data directly without additional API calls`);
  }

  // Suggest based on data structure
  if (Array.isArray(data)) {
    suggestions.push(`Response is an array with ${data.length} item(s)`);
    if (data.length > 0 && typeof data[0] === 'object' && 'id' in data[0]) {
      suggestions.push(`Access individual items via their ID in the endpoint path`);
    }
  }

  return suggestions;
}

/**
 * MCP Tool class for analyze_rest_response
 */
export class AnalyzeRestResponseTool {
  /**
   * Get the MCP tool definition
   */
  static getDefinition(): ToolDefinition {
    return {
      name: 'analyze_rest_response',
      description: `Analyzes REST API responses to understand structure, identify patterns, and discover related endpoints.

WHEN TO USE:
- After receiving a REST API response you need to understand
- To discover pagination patterns, HAL links, or embedded resources
- When response structure is complex or unclear
- To find related endpoints based on response data
- Before making multiple similar API calls (understand structure first)

WHAT IT RETURNS:
- success (boolean): Analysis completed successfully
- analysis (object): Detailed response analysis with:
  - responseType: "object", "array", or "primitive"
  - schema: Generated JSON schema of the response structure
  - pagination: Detected pagination pattern (page-based, offset-based, cursor-based, or none)
  - halLinks: Discovered HAL links (_links) to related resources
  - embeddedResources: Nested data structures in the response
  - relatedEndpoints: Suggested API endpoints inferred from response data
  - suggestions: LLM-friendly recommendations for next steps

HOW TO INTERPRET RESULTS:
- schema: Use this to understand field types and structure for future calls
- pagination.type: Shows how to request next/previous pages (check pagination.nextPageParams)
- halLinks: Direct links you can call with call_rest_api
- relatedEndpoints: Suggested endpoints based on IDs/references in response
- Combine with explore_rest_patterns for comprehensive API discovery

EXAMPLE USAGE:
{
  "service": "jsonplaceholder",
  "response": { "id": 1, "userId": 10, "title": "Post title", "body": "..." },
  "endpoint": "/posts/1"
}

LIMITATIONS:
- Only analyzes structure, does not validate data correctness or completeness
- May not detect custom or non-standard pagination schemes
- Requires response to be JSON (cannot analyze XML, CSV, or plain text)
- HAL link detection only works if API follows HAL specification`,
      inputSchema: {
        type: 'object',
        properties: {
          service: {
            type: 'string',
            description: 'Service identifier from registry',
          },
          response: {
            type: 'object',
            description: 'The response data to analyze (can be object or array)',
          },
          endpoint: {
            type: 'string',
            description: 'The endpoint that returned this response',
          },
        },
        required: ['service', 'response', 'endpoint'],
      },
    };
  }

  /**
   * Execute the tool
   */
  async execute(input: unknown): Promise<AnalysisResult> {
    // Validate input
    const validatedInput = AnalyzeRestResponseInputSchema.parse(input);

    // Analyze the response
    return analyzeRestResponse(validatedInput);
  }
}
