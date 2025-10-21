import { InterpretApiResponseTool } from '../../../../src/tools/diagnostic/interpret-api-response';

describe('InterpretApiResponseTool', () => {
  let tool: InterpretApiResponseTool;

  beforeEach(() => {
    tool = new InterpretApiResponseTool();
  });

  describe('Tool Definition', () => {
    it('should have correct tool name', () => {
      const definition = tool.getDefinition();
      expect(definition.name).toBe('interpret_api_response');
    });

    it('should have comprehensive description', () => {
      const definition = tool.getDefinition();
      expect(definition.description).toContain('WHEN TO USE');
      expect(definition.description).toContain('WHAT IT RETURNS');
      expect(definition.description).toContain('HOW TO INTERPRET');
      expect(definition.description).toContain('EXAMPLES');
      expect(definition.description).toContain('LIMITATIONS');
    });

    it('should have correct input schema', () => {
      const definition = tool.getDefinition();
      expect(definition.inputSchema.properties.response).toBeDefined();
      expect(definition.inputSchema.properties.intent).toBeDefined();
      expect(definition.inputSchema.properties.schema).toBeDefined();
      expect(definition.inputSchema.required).toContain('response');
    });
  });

  describe('Tool Execution', () => {
    it('should interpret simple object response', async () => {
      const input = {
        response: { id: 1, name: 'Test' },
        intent: 'fetch user',
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.interpretation).toBeDefined();
      expect(result.interpretation!.summary).toContain('fetch user');
      expect(result.interpretation!.mainResult).toEqual({ id: 1, name: 'Test' });
    });

    it('should interpret array response', async () => {
      const input = {
        response: [{ id: 1 }, { id: 2 }],
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.interpretation!.mainResult).toHaveLength(2);
      expect(result.interpretation!.pattern).toBe('array');
    });

    it('should interpret paginated response', async () => {
      const input = {
        response: {
          data: [{ id: 1 }],
          total: 100,
          page: 1,
        },
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.interpretation!.pattern).toBe('paginated_list');
      expect(result.interpretation!.mainResult).toEqual([{ id: 1 }]);
    });

    it('should detect errors in response', async () => {
      const input = {
        response: {
          error: 'Not Found',
          code: 404,
        },
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.interpretation!.anomalies.length).toBeGreaterThan(0);
      expect(result.interpretation!.dataQuality).toBe('low');
      expect(result.interpretation!.confidence).toBeLessThan(0.5);
    });

    it('should validate against provided schema', async () => {
      const input = {
        response: { id: '123', name: 'Product', price: 99.99 },
        schema: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            name: { type: 'string' },
            price: { type: 'number' },
          },
          required: ['id', 'name', 'price'],
        },
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.interpretation!.confidence).toBeGreaterThan(0.8);
    });

    it('should detect schema validation failures', async () => {
      const input = {
        response: { id: '123', name: 'Product', price: 'invalid' },
        schema: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            name: { type: 'string' },
            price: { type: 'number' },
          },
        },
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.interpretation!.anomalies.length).toBeGreaterThan(0);
    });

    it('should extract key fields', async () => {
      const input = {
        response: {
          id: 123,
          name: 'Product',
          status: 'active',
          price: 99.99,
          irrelevant: 'data',
        },
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.interpretation!.keyFields).toBeDefined();
      expect(result.interpretation!.keyFields!.id).toBe(123);
      expect(result.interpretation!.keyFields!.name).toBe('Product');
      expect(result.interpretation!.keyFields!.status).toBe('active');
      expect(result.interpretation!.keyFields!.price).toBe(99.99);
    });

    it('should suggest follow-up actions', async () => {
      const input = {
        response: {
          data: [{ id: 1 }],
          total: 100,
        },
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.interpretation!.suggestedFollowUp).toBeDefined();
      expect(result.interpretation!.suggestedFollowUp.length).toBeGreaterThan(0);

      // Should suggest fetching next page
      const nextPageAction = result.interpretation!.suggestedFollowUp.find(
        (a) => a.action === 'fetch_next_page'
      );
      expect(nextPageAction).toBeDefined();
    });

    it('should handle null response', async () => {
      const input = {
        response: null,
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.interpretation!.anomalies.length).toBeGreaterThan(0);
      expect(result.interpretation!.dataQuality).toBe('low');
    });

    it('should handle empty array', async () => {
      const input = {
        response: [],
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.interpretation!.anomalies.length).toBeGreaterThan(0);

      // Should suggest broadening search
      const broadenAction = result.interpretation!.suggestedFollowUp.find(
        (a) => a.action === 'broaden_search'
      );
      expect(broadenAction).toBeDefined();
    });
  });

  describe('Error Handling', () => {
    it('should handle missing response field gracefully', async () => {
      const input = {
        // Missing 'response' field - tool should handle gracefully
        intent: 'test',
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.interpretation).toBeDefined();
      // Undefined response should be detected as critical anomaly
      expect(result.interpretation!.anomalies.length).toBeGreaterThan(0);
      expect(result.interpretation!.anomalies[0].severity).toBe('critical');
    });

    it('should handle malformed input gracefully', async () => {
      const result = await tool.execute('invalid input');

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('Intent Handling', () => {
    it('should include intent in summary when provided', async () => {
      const input = {
        response: { data: 'test' },
        intent: 'fetch user data',
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.interpretation!.summary).toContain('Intent: fetch user data');
    });

    it('should work without intent', async () => {
      const input = {
        response: { data: 'test' },
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.interpretation).toBeDefined();
    });
  });

  describe('Confidence Scoring', () => {
    it('should have high confidence for well-structured data', async () => {
      const input = {
        response: {
          data: [{ id: 1, name: 'Item 1' }],
          total: 1,
        },
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.interpretation!.confidence).toBeGreaterThan(0.8);
    });

    it('should have low confidence for error responses', async () => {
      const input = {
        response: { error: 'Something went wrong' },
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.interpretation!.confidence).toBeLessThan(0.5);
    });
  });
});
