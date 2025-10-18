/**
 * Unit tests for analyze_rest_response tool
 */

import {
  analyzeRestResponse,
  AnalyzeRestResponseInput,
  AnalyzeRestResponseInputSchema,
} from '../../../../src/tools/discovery/analyze-rest-response';

describe('analyze_rest_response', () => {
  describe('Input Validation', () => {
    it('should validate correct input', () => {
      const input = {
        service: 'test-service',
        response: { id: 1, name: 'Test' },
        endpoint: '/api/test',
      };

      const result = AnalyzeRestResponseInputSchema.safeParse(input);
      expect(result.success).toBe(true);
    });

    it('should reject missing service', () => {
      const input = {
        response: { id: 1 },
        endpoint: '/api/test',
      };

      const result = AnalyzeRestResponseInputSchema.safeParse(input);
      expect(result.success).toBe(false);
    });

    it('should reject missing endpoint', () => {
      const input = {
        service: 'test-service',
        response: { id: 1 },
      };

      const result = AnalyzeRestResponseInputSchema.safeParse(input);
      expect(result.success).toBe(false);
    });
  });

  describe('Object Response Analysis', () => {
    it('should analyze simple object response', async () => {
      const input: AnalyzeRestResponseInput = {
        service: 'test-service',
        response: {
          id: '123',
          name: 'John Doe',
          email: 'john@example.com',
        },
        endpoint: '/api/users/123',
      };

      const result = await analyzeRestResponse(input);

      expect(result.structure.type).toBe('object');
      expect(result.structure.depth).toBe(0);
      expect(result.structure.totalFields).toBe(3);
      expect(result.structure.schema.type).toBe('object');
      expect(result.structure.schema.properties).toHaveProperty('id');
      expect(result.structure.schema.properties).toHaveProperty('name');
      expect(result.structure.schema.properties).toHaveProperty('email');
    });

    it('should analyze nested object response', async () => {
      const input: AnalyzeRestResponseInput = {
        service: 'test-service',
        response: {
          id: '123',
          user: {
            name: 'John',
            age: 30,
          },
          settings: {
            theme: 'dark',
            notifications: {
              email: true,
              sms: false,
            },
          },
        },
        endpoint: '/api/data/123',
      };

      const result = await analyzeRestResponse(input);

      expect(result.structure.type).toBe('object');
      expect(result.structure.depth).toBeGreaterThan(0);
      expect(result.structure.totalFields).toBeGreaterThan(3);
    });

    it('should detect JSON schema types correctly', async () => {
      const input: AnalyzeRestResponseInput = {
        service: 'test-service',
        response: {
          id: 123,
          price: 99.99,
          name: 'Product',
          active: true,
          tags: ['tag1', 'tag2'],
          created: '2025-10-18T10:00:00Z',
        },
        endpoint: '/api/products/123',
      };

      const result = await analyzeRestResponse(input);

      expect(result.structure.schema.properties.id.type).toBe('integer');
      expect(result.structure.schema.properties.price.type).toBe('number');
      expect(result.structure.schema.properties.name.type).toBe('string');
      expect(result.structure.schema.properties.active.type).toBe('boolean');
      expect(result.structure.schema.properties.tags.type).toBe('array');
      expect(result.structure.schema.properties.created.format).toBe('date-time');
    });
  });

  describe('Array Response Analysis', () => {
    it('should analyze array response', async () => {
      const input: AnalyzeRestResponseInput = {
        service: 'test-service',
        response: [
          { id: 1, name: 'Item 1' },
          { id: 2, name: 'Item 2' },
          { id: 3, name: 'Item 3' },
        ],
        endpoint: '/api/items',
      };

      const result = await analyzeRestResponse(input);

      expect(result.structure.type).toBe('array');
      expect(result.structure.itemCount).toBe(3);
      expect(result.structure.schema.type).toBe('array');
      expect(result.structure.schema.items.type).toBe('object');
      expect(result.structure.schema.items.properties).toHaveProperty('id');
      expect(result.structure.schema.items.properties).toHaveProperty('name');
    });

    it('should handle empty array', async () => {
      const input: AnalyzeRestResponseInput = {
        service: 'test-service',
        response: [],
        endpoint: '/api/items',
      };

      const result = await analyzeRestResponse(input);

      expect(result.structure.type).toBe('array');
      expect(result.structure.itemCount).toBe(0);
    });
  });

  describe('Pagination Detection', () => {
    it('should detect page-based pagination', async () => {
      const input: AnalyzeRestResponseInput = {
        service: 'test-service',
        response: {
          data: [],
          page: 1,
          pageSize: 10,
          totalPages: 5,
          total: 50,
        },
        endpoint: '/api/items',
      };

      const result = await analyzeRestResponse(input);

      expect(result.patterns.pagination).toBeDefined();
      expect(result.patterns.pagination?.type).toBe('page-based');
      expect(result.patterns.pagination?.keys).toContain('page');
      expect(result.patterns.pagination?.keys).toContain('pageSize');
    });

    it('should detect offset-based pagination', async () => {
      const input: AnalyzeRestResponseInput = {
        service: 'test-service',
        response: {
          data: [],
          offset: 0,
          limit: 20,
          total: 100,
        },
        endpoint: '/api/items',
      };

      const result = await analyzeRestResponse(input);

      expect(result.patterns.pagination).toBeDefined();
      expect(result.patterns.pagination?.type).toBe('offset-based');
      expect(result.patterns.pagination?.keys).toContain('offset');
      expect(result.patterns.pagination?.keys).toContain('limit');
    });

    it('should detect cursor-based pagination', async () => {
      const input: AnalyzeRestResponseInput = {
        service: 'test-service',
        response: {
          data: [],
          cursor: 'abc123',
          next: 'def456',
        },
        endpoint: '/api/items',
      };

      const result = await analyzeRestResponse(input);

      expect(result.patterns.pagination).toBeDefined();
      expect(result.patterns.pagination?.type).toBe('cursor-based');
      expect(result.patterns.pagination?.keys.length).toBeGreaterThan(0);
    });

    it('should not detect pagination when absent', async () => {
      const input: AnalyzeRestResponseInput = {
        service: 'test-service',
        response: {
          id: 1,
          name: 'Item',
        },
        endpoint: '/api/items/1',
      };

      const result = await analyzeRestResponse(input);

      expect(result.patterns.pagination).toBeUndefined();
    });
  });

  describe('HAL Links Detection', () => {
    it('should detect HAL _links', async () => {
      const input: AnalyzeRestResponseInput = {
        service: 'test-service',
        response: {
          id: 1,
          name: 'Item',
          _links: {
            self: { href: '/api/items/1' },
            related: { href: '/api/items/1/related' },
            parent: { href: '/api/collections/5' },
          },
        },
        endpoint: '/api/items/1',
      };

      const result = await analyzeRestResponse(input);

      expect(result.patterns.links).toBeDefined();
      expect(result.patterns.links?.length).toBe(3);
      expect(result.patterns.links).toContainEqual({
        rel: 'self',
        href: '/api/items/1',
      });
      expect(result.patterns.links).toContainEqual({
        rel: 'related',
        href: '/api/items/1/related',
      });
    });

    it('should detect links array', async () => {
      const input: AnalyzeRestResponseInput = {
        service: 'test-service',
        response: {
          id: 1,
          links: [
            { rel: 'self', href: '/api/items/1' },
            { rel: 'next', href: '/api/items/2' },
          ],
        },
        endpoint: '/api/items/1',
      };

      const result = await analyzeRestResponse(input);

      expect(result.patterns.links).toBeDefined();
      expect(result.patterns.links?.length).toBe(2);
    });

    it('should not detect links when absent', async () => {
      const input: AnalyzeRestResponseInput = {
        service: 'test-service',
        response: {
          id: 1,
          name: 'Item',
        },
        endpoint: '/api/items/1',
      };

      const result = await analyzeRestResponse(input);

      expect(result.patterns.links).toBeUndefined();
    });
  });

  describe('Embedded Resources Detection', () => {
    it('should detect _embedded resources', async () => {
      const input: AnalyzeRestResponseInput = {
        service: 'test-service',
        response: {
          id: 1,
          _embedded: {
            orders: [{ id: 'ORD-1' }],
            reviews: [{ id: 'REV-1' }],
          },
        },
        endpoint: '/api/users/1',
      };

      const result = await analyzeRestResponse(input);

      expect(result.patterns.embedded).toBeDefined();
      expect(result.patterns.embedded).toContain('orders');
      expect(result.patterns.embedded).toContain('reviews');
    });

    it('should not detect embedded when absent', async () => {
      const input: AnalyzeRestResponseInput = {
        service: 'test-service',
        response: {
          id: 1,
          name: 'Item',
        },
        endpoint: '/api/items/1',
      };

      const result = await analyzeRestResponse(input);

      expect(result.patterns.embedded).toBeUndefined();
    });
  });

  describe('Related Endpoints Extraction', () => {
    it('should extract endpoints from ID fields', async () => {
      const input: AnalyzeRestResponseInput = {
        service: 'test-service',
        response: {
          id: 'user-123',
          orderId: 'ORD-456',
          cartId: 'cart-789',
        },
        endpoint: '/api/users/123',
      };

      const result = await analyzeRestResponse(input);

      expect(result.relatedEndpoints.length).toBeGreaterThan(0);
      // Should extract order and cart endpoints
      const hasOrderEndpoint = result.relatedEndpoints.some(e => e.includes('ORD-456'));
      const hasCartEndpoint = result.relatedEndpoints.some(e => e.includes('cart-789'));
      expect(hasOrderEndpoint || hasCartEndpoint).toBe(true);
    });

    it('should extract endpoints from HAL links', async () => {
      const input: AnalyzeRestResponseInput = {
        service: 'test-service',
        response: {
          id: 1,
          _links: {
            self: { href: '/api/items/1' },
            related: { href: '/api/items/1/related' },
          },
        },
        endpoint: '/api/items/1',
      };

      const result = await analyzeRestResponse(input);

      expect(result.relatedEndpoints).toContain('/api/items/1/related');
      // Should not include self link
      expect(result.relatedEndpoints).not.toContain('/api/items/1');
    });

    it('should extract endpoints from nested objects', async () => {
      const input: AnalyzeRestResponseInput = {
        service: 'test-service',
        response: {
          id: 'user-1',
          orders: [
            { id: 'ORD-1', status: 'shipped' },
            { id: 'ORD-2', status: 'pending' },
          ],
        },
        endpoint: '/api/users/user-1',
      };

      const result = await analyzeRestResponse(input);

      // Should find order-related endpoints
      expect(result.relatedEndpoints.length).toBeGreaterThan(0);
    });
  });

  describe('Suggestions Generation', () => {
    it('should suggest pagination usage', async () => {
      const input: AnalyzeRestResponseInput = {
        service: 'test-service',
        response: {
          data: [],
          page: 1,
          pageSize: 10,
          totalPages: 5,
        },
        endpoint: '/api/items',
      };

      const result = await analyzeRestResponse(input);

      expect(result.suggestions.length).toBeGreaterThan(0);
      const hasPaginationSuggestion = result.suggestions.some(s =>
        s.toLowerCase().includes('pagination')
      );
      expect(hasPaginationSuggestion).toBe(true);
    });

    it('should suggest HAL link usage', async () => {
      const input: AnalyzeRestResponseInput = {
        service: 'test-service',
        response: {
          id: 1,
          _links: {
            self: { href: '/api/items/1' },
            next: { href: '/api/items/2' },
          },
        },
        endpoint: '/api/items/1',
      };

      const result = await analyzeRestResponse(input);

      expect(result.suggestions.length).toBeGreaterThan(0);
      const hasHALSuggestion = result.suggestions.some(s =>
        s.includes('HAL')
      );
      expect(hasHALSuggestion).toBe(true);
    });

    it('should suggest embedded resource usage', async () => {
      const input: AnalyzeRestResponseInput = {
        service: 'test-service',
        response: {
          id: 1,
          _embedded: {
            orders: [],
          },
        },
        endpoint: '/api/users/1',
      };

      const result = await analyzeRestResponse(input);

      expect(result.suggestions.length).toBeGreaterThan(0);
      const hasEmbeddedSuggestion = result.suggestions.some(s =>
        s.toLowerCase().includes('embedded')
      );
      expect(hasEmbeddedSuggestion).toBe(true);
    });

    it('should suggest array item access', async () => {
      const input: AnalyzeRestResponseInput = {
        service: 'test-service',
        response: [
          { id: 1, name: 'Item 1' },
          { id: 2, name: 'Item 2' },
        ],
        endpoint: '/api/items',
      };

      const result = await analyzeRestResponse(input);

      expect(result.suggestions.length).toBeGreaterThan(0);
      const hasArraySuggestion = result.suggestions.some(s =>
        s.toLowerCase().includes('array')
      );
      expect(hasArraySuggestion).toBe(true);
    });
  });
});
