import { ResponseInterpreter, DataQuality } from '../../../src/engine/response-interpreter';

describe('ResponseInterpreter', () => {
  let interpreter: ResponseInterpreter;

  beforeEach(() => {
    interpreter = new ResponseInterpreter();
  });

  describe('Pattern Detection', () => {
    it('should detect paginated_list pattern', () => {
      const response = {
        data: [{ id: 1 }, { id: 2 }],
        total: 10,
        page: 1,
      };

      const result = interpreter.interpret(response);

      expect(result.pattern).toBe('paginated_list');
      expect(result.mainResult).toEqual([{ id: 1 }, { id: 2 }]);
    });

    it('should detect single_resource pattern', () => {
      const response = { id: 123, name: 'Test Resource' };

      const result = interpreter.interpret(response);

      expect(result.pattern).toBe('single_resource');
      expect(result.mainResult).toEqual(response);
    });

    it('should detect graphql_data pattern', () => {
      const response = {
        data: { user: { id: 1, name: 'User' } },
      };

      const result = interpreter.interpret(response);

      expect(result.pattern).toBe('graphql_data');
      expect(result.mainResult).toEqual({ user: { id: 1, name: 'User' } });
    });

    it('should detect success_wrapper pattern', () => {
      const response = {
        success: true,
        result: { message: 'Operation completed' },
      };

      const result = interpreter.interpret(response);

      expect(result.pattern).toBe('success_wrapper');
      expect(result.mainResult).toEqual({ message: 'Operation completed' });
    });

    it('should detect array pattern', () => {
      const response = [{ id: 1 }, { id: 2 }, { id: 3 }];

      const result = interpreter.interpret(response);

      expect(result.pattern).toBe('array');
      expect(result.mainResult).toEqual(response);
    });
  });

  describe('Key Field Extraction', () => {
    it('should extract common key fields', () => {
      const response = {
        id: 123,
        name: 'Test',
        status: 'active',
        price: 99.99,
        irrelevant: 'data',
      };

      const result = interpreter.interpret(response);

      expect(result.keyFields).toBeDefined();
      expect(result.keyFields!.id).toBe(123);
      expect(result.keyFields!.name).toBe('Test');
      expect(result.keyFields!.status).toBe('active');
      expect(result.keyFields!.price).toBe(99.99);
      expect(result.keyFields!.irrelevant).toBeUndefined();
    });

    it('should extract timestamp fields', () => {
      const response = {
        id: 1,
        createdAt: '2025-01-01T00:00:00Z',
        updatedAt: '2025-01-02T00:00:00Z',
      };

      const result = interpreter.interpret(response);

      expect(result.keyFields!.createdAt).toBe('2025-01-01T00:00:00Z');
      expect(result.keyFields!.updatedAt).toBe('2025-01-02T00:00:00Z');
    });
  });

  describe('Anomaly Detection', () => {
    it('should detect null response as critical anomaly', () => {
      const result = interpreter.interpret(null);

      expect(result.anomalies).toHaveLength(1);
      expect(result.anomalies[0].severity).toBe('critical');
      expect(result.anomalies[0].field).toBe('response');
      expect(result.anomalies[0].message).toContain('null or undefined');
    });

    it('should detect error field as critical anomaly', () => {
      const response = {
        error: 'Not Found',
        code: 404,
      };

      const result = interpreter.interpret(response);

      const errorAnomaly = result.anomalies.find((a) => a.field === 'error');
      expect(errorAnomaly).toBeDefined();
      expect(errorAnomaly!.severity).toBe('critical');
      expect(errorAnomaly!.message).toContain('API returned error');
    });

    it('should detect empty array as info anomaly', () => {
      const result = interpreter.interpret([]);

      expect(result.anomalies).toHaveLength(1);
      expect(result.anomalies[0].severity).toBe('info');
      expect(result.anomalies[0].message).toContain('empty array');
    });

    it('should detect missing pagination metadata as info anomaly', () => {
      const response = {
        data: [{ id: 1 }, { id: 2 }],
        // Missing total/count
      };

      const result = interpreter.interpret(response);

      const paginationAnomaly = result.anomalies.find((a) => a.field === 'total/count');
      expect(paginationAnomaly).toBeDefined();
      expect(paginationAnomaly!.severity).toBe('info');
    });
  });

  describe('Schema Validation', () => {
    it('should validate against JSON schema successfully', () => {
      const response = {
        id: '123',
        name: 'Product',
        price: 99.99,
      };

      const schema = {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          price: { type: 'number' },
        },
        required: ['id', 'name', 'price'],
      };

      const result = interpreter.interpret(response, undefined, schema);

      expect(result.confidence).toBeGreaterThan(0.8);
      expect(result.anomalies).toHaveLength(0);
    });

    it('should detect schema validation failures', () => {
      const response = {
        id: '123',
        name: 'Product',
        price: 'invalid', // Should be number
      };

      const schema = {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          price: { type: 'number' },
        },
        required: ['id', 'name', 'price'],
      };

      const result = interpreter.interpret(response, undefined, schema);

      const schemaAnomaly = result.anomalies.find((a) => a.field.includes('price'));
      expect(schemaAnomaly).toBeDefined();
      expect(schemaAnomaly!.severity).toBe('warning');
      expect(schemaAnomaly!.message).toContain('Schema validation failed');
    });

    it('should detect missing required fields', () => {
      const response = {
        id: '123',
        // Missing name and price
      };

      const schema = {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          price: { type: 'number' },
        },
        required: ['id', 'name', 'price'],
      };

      const result = interpreter.interpret(response, undefined, schema);

      expect(result.anomalies.length).toBeGreaterThan(0);
      expect(result.confidence).toBeLessThan(0.7);
    });
  });

  describe('Confidence Calculation', () => {
    it('should have high confidence for well-structured response', () => {
      const response = {
        data: [{ id: 1, name: 'Item 1' }],
        total: 1,
      };

      const result = interpreter.interpret(response);

      expect(result.confidence).toBeGreaterThan(0.8);
    });

    it('should have low confidence for response with errors', () => {
      const response = {
        error: 'Something went wrong',
      };

      const result = interpreter.interpret(response);

      expect(result.confidence).toBeLessThan(0.5);
    });

    it('should reduce confidence for schema validation failures', () => {
      const response = { invalid: 'data' };
      const schema = {
        type: 'object',
        properties: { valid: { type: 'string' } },
        required: ['valid'],
      };

      const result = interpreter.interpret(response, undefined, schema);

      expect(result.confidence).toBeLessThan(0.7);
    });
  });

  describe('Data Quality Assessment', () => {
    it('should assess high quality for clean response', () => {
      const response = {
        data: [{ id: 1 }],
        total: 1,
      };

      const result = interpreter.interpret(response);

      expect(result.dataQuality).toBe(DataQuality.HIGH);
    });

    it('should assess low quality for response with critical anomalies', () => {
      const response = {
        error: 'Critical error',
      };

      const result = interpreter.interpret(response);

      expect(result.dataQuality).toBe(DataQuality.LOW);
    });

    it('should assess low or medium quality for response with validation failures', () => {
      const response = { invalid: 'data' };
      const schema = {
        type: 'object',
        properties: { valid: { type: 'string' } },
        required: ['valid'],
      };

      const result = interpreter.interpret(response, undefined, schema);

      // Should have warnings from schema validation, might be MEDIUM or LOW depending on severity
      expect([DataQuality.LOW, DataQuality.MEDIUM]).toContain(result.dataQuality);
      expect(result.anomalies.length).toBeGreaterThan(0);
    });
  });

  describe('Summary Generation', () => {
    it('should generate summary with intent', () => {
      const response = { data: [{ id: 1 }] };

      const result = interpreter.interpret(response, 'fetch products');

      expect(result.summary).toContain('Intent: fetch products');
    });

    it('should describe array responses', () => {
      const response = [{ id: 1 }, { id: 2 }];

      const result = interpreter.interpret(response);

      expect(result.summary).toContain('array with 2 item(s)');
    });

    it('should describe object responses', () => {
      const response = { id: 1, name: 'Test' };

      const result = interpreter.interpret(response);

      expect(result.summary).toContain('object with 2 field(s)');
    });

    it('should describe null responses', () => {
      const result = interpreter.interpret(null);

      expect(result.summary).toContain('null or empty response');
    });

    it('should mention detected pattern', () => {
      const response = {
        data: [{ id: 1 }],
      };

      const result = interpreter.interpret(response);

      expect(result.summary).toContain('paginated list pattern');
    });
  });

  describe('Follow-up Suggestions', () => {
    it('should suggest error investigation for critical anomalies', () => {
      const response = { error: 'Critical error' };

      const result = interpreter.interpret(response);

      const errorAction = result.suggestedFollowUp.find(
        (a) => a.action === 'investigate_error'
      );
      expect(errorAction).toBeDefined();
      expect(errorAction!.priority).toBe('high');
      expect(errorAction!.tool).toBe('get_system_health');
    });

    it('should suggest broadening search for empty results', () => {
      const result = interpreter.interpret([]);

      const broadenAction = result.suggestedFollowUp.find(
        (a) => a.action === 'broaden_search'
      );
      expect(broadenAction).toBeDefined();
      expect(broadenAction!.priority).toBe('medium');
    });

    it('should suggest fetching next page for paginated results', () => {
      const response = {
        data: [{ id: 1 }, { id: 2 }],
        total: 10,
      };

      const result = interpreter.interpret(response);

      const nextPageAction = result.suggestedFollowUp.find(
        (a) => a.action === 'fetch_next_page'
      );
      expect(nextPageAction).toBeDefined();
      expect(nextPageAction!.priority).toBe('low');
    });

    it('should suggest verification for low data quality', () => {
      const response = { error: 'Error' };

      const result = interpreter.interpret(response);

      const verifyAction = result.suggestedFollowUp.find((a) => a.action === 'verify_data');
      expect(verifyAction).toBeDefined();
      expect(verifyAction!.priority).toBe('high');
    });

    it('should suggest fetching details for responses with IDs', () => {
      const response = [{ id: 1 }, { id: 2 }, { id: 3 }];

      const result = interpreter.interpret(response);

      const detailsAction = result.suggestedFollowUp.find(
        (a) => a.action === 'fetch_details'
      );
      expect(detailsAction).toBeDefined();
    });
  });

  describe('Edge Cases', () => {
    it('should handle primitive responses', () => {
      const result = interpreter.interpret('simple string');

      expect(result.mainResult).toBe('simple string');
      expect(result.confidence).toBeGreaterThan(0);
    });

    it('should handle numeric responses', () => {
      const result = interpreter.interpret(42);

      expect(result.mainResult).toBe(42);
      expect(result.summary).toContain('number value');
    });

    it('should handle boolean responses', () => {
      const result = interpreter.interpret(true);

      expect(result.mainResult).toBe(true);
    });

    it('should handle deeply nested responses', () => {
      const response = {
        data: {
          user: {
            profile: {
              settings: {
                theme: 'dark',
              },
            },
          },
        },
      };

      const result = interpreter.interpret(response);

      expect(result).toBeDefined();
      expect(result.confidence).toBeGreaterThan(0);
    });

    it('should handle circular references gracefully', () => {
      const circular: any = { id: 1 };
      circular.self = circular;

      // Should not throw
      expect(() => interpreter.interpret(circular)).not.toThrow();
    });
  });
});
