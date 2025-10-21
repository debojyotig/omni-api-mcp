import { SummarizeMultiApiResultsTool } from '../../../../src/tools/diagnostic/summarize-results';

describe('SummarizeMultiApiResultsTool', () => {
  let tool: SummarizeMultiApiResultsTool;

  beforeEach(() => {
    tool = new SummarizeMultiApiResultsTool();
  });

  describe('Tool Definition', () => {
    it('should have correct tool name', () => {
      const definition = tool.getDefinition();
      expect(definition.name).toBe('summarize_multi_api_results');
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
      expect(definition.inputSchema.properties.results).toBeDefined();
      expect(definition.inputSchema.properties.correlationKey).toBeDefined();
      expect(definition.inputSchema.properties.intent).toBeDefined();
      expect(definition.inputSchema.required).toContain('results');
    });
  });

  describe('Simple Merge (No Correlation)', () => {
    it('should merge results from multiple sources', async () => {
      const input = {
        results: [
          { source: 'api1', response: { users: 100 } },
          { source: 'api2', response: { orders: 50 } },
        ],
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.summary!.sourceCount).toBe(2);
      expect(result.summary!.sources).toContain('api1');
      expect(result.summary!.sources).toContain('api2');
      expect(result.summary!.combinedData).toEqual({
        users: 100,
        orders: 50,
      });
    });

    it('should detect no inconsistencies when merging non-overlapping data', async () => {
      const input = {
        results: [
          { source: 'api1', response: { field1: 'value1' } },
          { source: 'api2', response: { field2: 'value2' } },
        ],
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.summary!.inconsistencies).toHaveLength(0);
      expect(result.summary!.dataQuality).toBe('high');
    });
  });

  describe('Correlation by Key', () => {
    it('should correlate results by provided key', async () => {
      const input = {
        results: [
          { source: 'orders', response: { orderId: '123', status: 'pending' } },
          { source: 'shipping', response: { orderId: '123', trackingId: 'TRACK123' } },
        ],
        correlationKey: 'orderId',
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.summary!.correlations).toBeDefined();
      expect(result.summary!.correlations).toHaveLength(1);
      expect(result.summary!.correlations![0].key).toBe('123');
      expect(result.summary!.correlations![0].matchCount).toBe(2);
      expect(result.summary!.correlations![0].sources).toContain('orders');
      expect(result.summary!.correlations![0].sources).toContain('shipping');
    });

    it('should merge data for correlated records', async () => {
      const input = {
        results: [
          { source: 'api1', response: { id: '1', name: 'Product A' } },
          { source: 'api2', response: { id: '1', price: 99.99 } },
        ],
        correlationKey: 'id',
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.summary!.combinedData).toEqual({
        id: '1',
        name: 'Product A',
        price: 99.99,
      });
    });

    it('should handle nested correlation keys', async () => {
      const input = {
        results: [
          { source: 'api1', response: { data: { id: '1' }, value: 'a' } },
          { source: 'api2', response: { data: { id: '1' }, value: 'b' } },
        ],
        correlationKey: 'data.id',
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.summary!.correlations).toBeDefined();
      expect(result.summary!.correlations![0].matchCount).toBe(2);
    });
  });

  describe('Inconsistency Detection', () => {
    it('should detect value inconsistencies across sources', async () => {
      const input = {
        results: [
          { source: 'orders', response: { orderId: '123', status: 'shipped' } },
          { source: 'shipping', response: { orderId: '123', status: 'delivered' } },
        ],
        correlationKey: 'orderId',
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.summary!.inconsistencies.length).toBeGreaterThan(0);

      const statusInconsistency = result.summary!.inconsistencies.find((i) =>
        i.fields.includes('status')
      );
      expect(statusInconsistency).toBeDefined();
      expect(statusInconsistency!.values.orders).toBe('shipped');
      expect(statusInconsistency!.values.shipping).toBe('delivered');
    });

    it('should assess severity of inconsistencies', async () => {
      const input = {
        results: [
          { source: 'api1', response: { id: '1', status: 'active' } },
          { source: 'api2', response: { id: '1', status: 'inactive' } },
        ],
        correlationKey: 'id',
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);

      const statusInconsistency = result.summary!.inconsistencies.find((i) =>
        i.fields.includes('status')
      );
      expect(statusInconsistency).toBeDefined();
      expect(statusInconsistency!.severity).toBe('critical');
    });

    it('should detect amount/price inconsistencies as warnings', async () => {
      const input = {
        results: [
          { source: 'api1', response: { id: '1', price: 99.99 } },
          { source: 'api2', response: { id: '1', price: 100.0 } },
        ],
        correlationKey: 'id',
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);

      const priceInconsistency = result.summary!.inconsistencies.find((i) =>
        i.fields.includes('price')
      );
      expect(priceInconsistency).toBeDefined();
      expect(priceInconsistency!.severity).toBe('warning');
    });
  });

  describe('Data Quality Assessment', () => {
    it('should assess high quality when no inconsistencies', async () => {
      const input = {
        results: [
          { source: 'api1', response: { id: '1', value: 'a' } },
          { source: 'api2', response: { id: '1', value: 'a' } },
        ],
        correlationKey: 'id',
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.summary!.dataQuality).toBe('high');
      expect(result.summary!.confidence).toBeGreaterThan(0.8);
    });

    it('should assess low quality with critical inconsistencies', async () => {
      const input = {
        results: [
          { source: 'api1', response: { id: '1', status: 'active' } },
          { source: 'api2', response: { id: '1', status: 'inactive' } },
        ],
        correlationKey: 'id',
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.summary!.dataQuality).toBe('low');
      expect(result.summary!.confidence).toBeLessThan(0.5);
    });

    it('should assess medium quality with warning-level inconsistencies', async () => {
      const input = {
        results: [
          { source: 'api1', response: { id: '1', price: 99.99 } },
          { source: 'api2', response: { id: '1', price: 100.0 } },
        ],
        correlationKey: 'id',
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.summary!.dataQuality).toBe('medium');
    });
  });

  describe('Missing Data Detection', () => {
    it('should detect null responses', async () => {
      const input = {
        results: [
          { source: 'api1', response: null },
          { source: 'api2', response: { data: 'test' } },
        ],
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.summary!.missingData).toBeDefined();
      expect(result.summary!.missingData).toContain('api1.response');
    });

    it('should detect empty object responses', async () => {
      const input = {
        results: [
          { source: 'api1', response: {} },
          { source: 'api2', response: { data: 'test' } },
        ],
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.summary!.missingData).toBeDefined();
      expect(result.summary!.missingData).toContain('api1.data');
    });
  });

  describe('Summary Generation', () => {
    it('should generate summary with intent', async () => {
      const input = {
        results: [
          { source: 'api1', response: { data: 'test' } },
        ],
        intent: 'verify order status',
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.summary!.summary).toContain('Intent: verify order status');
    });

    it('should mention correlation in summary', async () => {
      const input = {
        results: [
          { source: 'api1', response: { id: '1' } },
          { source: 'api2', response: { id: '1' } },
        ],
        correlationKey: 'id',
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.summary!.summary).toContain('Correlated');
      expect(result.summary!.summary).toContain('using id');
    });

    it('should mention inconsistencies in summary', async () => {
      const input = {
        results: [
          { source: 'api1', response: { id: '1', status: 'active' } },
          { source: 'api2', response: { id: '1', status: 'inactive' } },
        ],
        correlationKey: 'id',
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.summary!.summary).toContain('critical inconsistency');
    });

    it('should indicate no inconsistencies when data matches', async () => {
      const input = {
        results: [
          { source: 'api1', response: { id: '1', value: 'test' } },
          { source: 'api2', response: { id: '1', value: 'test' } },
        ],
        correlationKey: 'id',
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.summary!.summary).toContain('No inconsistencies detected');
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid input', async () => {
      const input = {
        results: [], // Empty array (min 1 required)
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should handle malformed input gracefully', async () => {
      const result = await tool.execute('invalid input');

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should detect missing response fields as missing data', async () => {
      const input = {
        results: [
          { source: 'api1', response: null }, // Null response
        ],
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.summary).toBeDefined();
      expect(result.summary!.missingData).toBeDefined();
      expect(result.summary!.missingData).toContain('api1.response');
    });
  });

  describe('Multiple Correlations', () => {
    it('should handle multiple distinct correlation keys', async () => {
      const input = {
        results: [
          { source: 'api1', response: { id: '1', value: 'a' } },
          { source: 'api2', response: { id: '1', value: 'b' } },
          { source: 'api3', response: { id: '2', value: 'c' } },
        ],
        correlationKey: 'id',
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.summary!.correlations).toBeDefined();
      expect(result.summary!.correlations).toHaveLength(2);
      expect(result.summary!.correlations!.map((c) => c.key)).toContain('1');
      expect(result.summary!.correlations!.map((c) => c.key)).toContain('2');
    });
  });

  describe('Edge Cases', () => {
    it('should handle single result', async () => {
      const input = {
        results: [{ source: 'api1', response: { data: 'test' } }],
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.summary!.sourceCount).toBe(1);
    });

    it('should handle results with different structures', async () => {
      const input = {
        results: [
          { source: 'api1', response: { type: 'A', value: 1 } },
          { source: 'api2', response: { type: 'B', count: 2 } },
          { source: 'api3', response: { type: 'C', items: [] } },
        ],
      };

      const result = await tool.execute(input);

      expect(result.success).toBe(true);
      expect(result.summary).toBeDefined();
    });
  });
});
