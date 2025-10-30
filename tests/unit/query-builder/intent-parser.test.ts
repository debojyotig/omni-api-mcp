/**
 * Tests for IntentParser
 *
 * Tests natural language intent parsing into structured query components
 */

import { IntentParser } from '../../../src/query-builder/intent-parser.js';
import type { ParsedIntent } from '../../../src/types/query-builder.js';

describe('IntentParser', () => {
  let parser: IntentParser;

  beforeEach(() => {
    parser = new IntentParser();
  });

  describe('Action Extraction', () => {
    it('should extract "search" action from "find" keyword', async () => {
      const intent = await parser.parse('Find all errors');
      expect(intent.action).toBe('search');
    });

    it('should extract "count" action from "count" keyword', async () => {
      const intent = await parser.parse('Count errors');
      expect(intent.action).toBe('count');
    });

    it('should extract "count" action from "how many" phrase', async () => {
      const intent = await parser.parse('How many errors occurred?');
      expect(intent.action).toBe('count');
    });

    it('should extract "aggregate" action from "average" keyword', async () => {
      const intent = await parser.parse('Average response time');
      expect(intent.action).toBe('aggregate');
    });

    it('should extract "list" action from "list" keyword', async () => {
      const intent = await parser.parse('List all services');
      expect(intent.action).toBe('list');
    });

    it('should extract "filter" action from "filter" keyword', async () => {
      const intent = await parser.parse('Filter errors by status code');
      expect(intent.action).toBe('filter');
    });

    it('should default to "search" for ambiguous intent', async () => {
      const intent = await parser.parse('Show me something');
      expect(intent.action).toBe('search');
    });
  });

  describe('Entity Extraction', () => {
    it('should extract "error" entity', async () => {
      const intent = await parser.parse('Find all errors');
      expect(intent.entity).toBe('error');
    });

    it('should extract "trace" entity', async () => {
      const intent = await parser.parse('Show traces in production');
      expect(intent.entity).toBe('trace');
    });

    it('should extract "log" entity', async () => {
      const intent = await parser.parse('Search logs for exceptions');
      expect(intent.entity).toBe('log');
    });

    it('should extract "commit" entity', async () => {
      const intent = await parser.parse('List commits from last week');
      expect(intent.entity).toBe('commit');
    });

    it('should extract "issue" entity', async () => {
      const intent = await parser.parse('Find open issues');
      expect(intent.entity).toBe('issue');
    });

    it('should extract "pull request" entity', async () => {
      const intent = await parser.parse('Show me pull requests');
      expect(intent.entity).toBe('pull request');
    });

    it('should default to "event" for unknown entity', async () => {
      const intent = await parser.parse('Find all widgets');
      expect(intent.entity).toBe('event');
    });
  });

  describe('Filter Extraction', () => {
    it('should extract HTTP status code filter', async () => {
      const intent = await parser.parse('Find 500 errors');

      expect(intent.filters).toContainEqual({
        field: 'http.status_code',
        operator: 'eq',
        value: 500
      });
    });

    it('should extract 4xx status code filter', async () => {
      const intent = await parser.parse('Show all 404 errors');

      expect(intent.filters).toContainEqual({
        field: 'http.status_code',
        operator: 'eq',
        value: 404
      });
    });

    it('should extract service filter', async () => {
      const intent = await parser.parse('Find errors in production API');

      const serviceFilter = intent.filters.find(f => f.field === 'service');
      expect(serviceFilter).toEqual({
        field: 'service',
        operator: 'eq',
        value: 'production'
      });
    });

    it('should extract environment filter from "in production"', async () => {
      const intent = await parser.parse('Show errors in production');

      const envFilter = intent.filters.find(f => f.field === 'env');
      expect(envFilter).toEqual({
        field: 'env',
        operator: 'eq',
        value: 'production'
      });
    });

    it('should extract environment filter from "on staging"', async () => {
      const intent = await parser.parse('List errors on staging');

      const envFilter = intent.filters.find(f => f.field === 'env');
      expect(envFilter).toEqual({
        field: 'env',
        operator: 'eq',
        value: 'staging'
      });
    });

    it('should extract multiple filters', async () => {
      const intent = await parser.parse('Find 500 errors in production API');

      expect(intent.filters).toContainEqual({
        field: 'http.status_code',
        operator: 'eq',
        value: 500
      });
      expect(intent.filters).toContainEqual({
        field: 'service',
        operator: 'eq',
        value: 'production'
      });
    });

    it('should return empty array when no filters found', async () => {
      const intent = await parser.parse('Find all errors');

      expect(intent.filters).toEqual([]);
    });

    describe('Service Name Extraction (Pattern 2 Fix)', () => {
      it('should extract hyphenated service name from "for service-name service"', async () => {
        const intent = await parser.parse('Find APM traces for mcu-claims-aggregate-api service in k8s-prod environment');

        const serviceFilter = intent.filters.find(f => f.field === 'service');
        expect(serviceFilter).toEqual({
          field: 'service',
          operator: 'eq',
          value: 'mcu-claims-aggregate-api'
        });
      });

      it('should extract service name with "aggregate" keyword in name', async () => {
        const intent = await parser.parse('Check traces for payment-aggregate-service api');

        const serviceFilter = intent.filters.find(f => f.field === 'service');
        expect(serviceFilter).toEqual({
          field: 'service',
          operator: 'eq',
          value: 'payment-aggregate-service'
        });
      });

      it('should extract service name from "for service-name api" pattern', async () => {
        const intent = await parser.parse('Find errors for auth-service api from last hour');

        const serviceFilter = intent.filters.find(f => f.field === 'service');
        expect(serviceFilter).toEqual({
          field: 'service',
          operator: 'eq',
          value: 'auth-service'
        });
      });

      it('should not capture "in" as service name', async () => {
        const intent = await parser.parse('Find APM traces for claims-api service in production');

        const serviceFilter = intent.filters.find(f => f.field === 'service');
        expect(serviceFilter).toEqual({
          field: 'service',
          operator: 'eq',
          value: 'claims-api'
        });
        // Should not be "in"
        expect(serviceFilter?.value).not.toBe('in');
      });

      it('should extract service name with multiple hyphens', async () => {
        const intent = await parser.parse('Check for user-authentication-jwt-service service');

        const serviceFilter = intent.filters.find(f => f.field === 'service');
        expect(serviceFilter).toEqual({
          field: 'service',
          operator: 'eq',
          value: 'user-authentication-jwt-service'
        });
      });

      it('should extract service with underscores and hyphens', async () => {
        const intent = await parser.parse('Find traces for payment_processor-v2 api');

        const serviceFilter = intent.filters.find(f => f.field === 'service');
        expect(serviceFilter).toEqual({
          field: 'service',
          operator: 'eq',
          value: 'payment_processor-v2'
        });
      });

      it('should extract service from "for NAME in" pattern without "service" keyword', async () => {
        const intent = await parser.parse('Find metrics for mcu-claims-aggregate-api in navigation-prod-3');

        const serviceFilter = intent.filters.find(f => f.field === 'service');
        expect(serviceFilter).toEqual({
          field: 'service',
          operator: 'eq',
          value: 'mcu-claims-aggregate-api'
        });

        const envFilter = intent.filters.find(f => f.field === 'env');
        expect(envFilter).toEqual({
          field: 'env',
          operator: 'eq',
          value: 'navigation-prod-3'
        });
      });
    });
  });

  describe('Time Range Extraction', () => {
    it('should extract "last N hours" pattern', async () => {
      const intent = await parser.parse('Show errors in the last 24 hours');

      expect(intent.timeRange).toBeDefined();
      expect(intent.timeRange?.relative).toBe('last 24 hours');
      expect(intent.timeRange?.start).toBeDefined();
      expect(intent.timeRange?.end).toBeDefined();
    });

    it('should extract "last N days" pattern', async () => {
      const intent = await parser.parse('Find errors from the last 7 days');

      expect(intent.timeRange?.relative).toBe('last 7 days');
    });

    it('should extract "last N weeks" pattern', async () => {
      const intent = await parser.parse('Show commits from last 2 weeks');

      expect(intent.timeRange?.relative).toBe('last 2 weeks');
    });

    it('should extract "past N hours" pattern', async () => {
      const intent = await parser.parse('List errors from past 6 hours');

      expect(intent.timeRange?.relative).toBe('last 6 hours');
    });

    it('should calculate correct start time for "last 24 hours"', async () => {
      const now = new Date();
      const intent = await parser.parse('Show errors in the last 24 hours');

      const startTime = new Date(intent.timeRange!.start);
      const timeDiff = now.getTime() - startTime.getTime();
      const hoursDiff = timeDiff / (1000 * 60 * 60);

      expect(hoursDiff).toBeCloseTo(24, 0);
    });

    it('should use context time range if provided', async () => {
      const context = {
        timeRange: {
          start: '2023-01-01T00:00:00Z',
          end: '2023-01-02T00:00:00Z',
          relative: 'custom range'
        }
      };

      const intent = await parser.parse('Find errors', context);

      expect(intent.timeRange).toEqual(context.timeRange);
    });

    it('should default to "last 24 hours" when no time range specified', async () => {
      const intent = await parser.parse('Find errors');

      expect(intent.timeRange).toBeDefined();
      expect(intent.timeRange?.relative).toBe('last 24 hours');
    });
  });

  describe('Aggregation Extraction', () => {
    it('should extract "count" aggregation', async () => {
      const intent = await parser.parse('Count errors by service');

      expect(intent.aggregation).toEqual({
        function: 'count'
      });
    });

    it('should extract "avg" aggregation from "average"', async () => {
      const intent = await parser.parse('Average response time');

      expect(intent.aggregation).toEqual({
        function: 'avg'
      });
    });

    it('should extract "sum" aggregation', async () => {
      const intent = await parser.parse('Sum all request durations');

      expect(intent.aggregation).toEqual({
        function: 'sum'
      });
    });

    it('should extract "sum" aggregation from "total"', async () => {
      const intent = await parser.parse('Total errors');

      expect(intent.aggregation).toEqual({
        function: 'sum'
      });
    });

    it('should return undefined when no aggregation specified', async () => {
      const intent = await parser.parse('Find errors');

      expect(intent.aggregation).toBeUndefined();
    });
  });

  describe('Limit Extraction', () => {
    it('should extract limit from "top N" pattern', async () => {
      const intent = await parser.parse('Show top 10 errors');

      expect(intent.limit).toBe(10);
    });

    it('should extract limit from "first N" pattern', async () => {
      const intent = await parser.parse('Get first 5 commits');

      expect(intent.limit).toBe(5);
    });

    it('should extract limit from "limit N" pattern', async () => {
      const intent = await parser.parse('List errors limit 100');

      expect(intent.limit).toBe(100);
    });

    it('should return undefined when no limit specified', async () => {
      const intent = await parser.parse('Find all errors');

      expect(intent.limit).toBeUndefined();
    });
  });

  describe('Complex Intent Parsing', () => {
    it('should parse complex DataDog query intent', async () => {
      const intent = await parser.parse('Find all 500 errors in production API from the last 24 hours');

      expect(intent.action).toBe('search');
      expect(intent.entity).toBe('error');
      expect(intent.filters).toContainEqual({
        field: 'http.status_code',
        operator: 'eq',
        value: 500
      });
      expect(intent.filters).toContainEqual({
        field: 'service',
        operator: 'eq',
        value: 'production'
      });
      expect(intent.timeRange?.relative).toBe('last 24 hours');
    });

    it('should parse GitHub query intent', async () => {
      const intent = await parser.parse('List open issues from last 7 days');

      expect(intent.action).toBe('list');
      expect(intent.entity).toBe('issue');
      expect(intent.timeRange?.relative).toBe('last 7 days');
    });

    it('should parse aggregation query with filters', async () => {
      const intent = await parser.parse('Count 500 errors in production from last week');

      expect(intent.action).toBe('count');
      expect(intent.entity).toBe('error');
      expect(intent.aggregation).toEqual({ function: 'count' });
      expect(intent.filters).toContainEqual({
        field: 'http.status_code',
        operator: 'eq',
        value: 500
      });
      expect(intent.timeRange?.relative).toBe('last 7 days');
    });

    it('should parse limited results query', async () => {
      const intent = await parser.parse('Show top 10 errors on staging');

      expect(intent.action).toBe('search');
      expect(intent.entity).toBe('error');
      expect(intent.limit).toBe(10);
      expect(intent.filters).toContainEqual({
        field: 'env',
        operator: 'eq',
        value: 'staging'
      });
    });
  });

  describe('Sort Extraction', () => {
    it('should return undefined for sort in MVP', async () => {
      const intent = await parser.parse('Find errors sorted by time');

      expect(intent.sort).toBeUndefined();
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty intent string', async () => {
      const intent = await parser.parse('');

      expect(intent.action).toBe('search');
      expect(intent.entity).toBe('event');
      expect(intent.filters).toEqual([]);
    });

    it('should handle intent with only action', async () => {
      const intent = await parser.parse('Count');

      expect(intent.action).toBe('count');
      expect(intent.aggregation).toEqual({ function: 'count' });
    });

    it('should be case-insensitive', async () => {
      const intent1 = await parser.parse('FIND ERRORS');
      const intent2 = await parser.parse('find errors');

      expect(intent1.action).toBe(intent2.action);
      expect(intent1.entity).toBe(intent2.entity);
    });

    it('should handle plurals', async () => {
      const intent = await parser.parse('Find error');  // singular
      expect(intent.entity).toBe('error');

      const intent2 = await parser.parse('Find errors');  // plural
      expect(intent2.entity).toBe('error');
    });
  });

  describe('Operation Pattern Extraction', () => {
    it('should extract graphql operation pattern', async () => {
      const intent = await parser.parse('Check graphql operation error rate for service-name');

      const opFilter = intent.filters.find(f => f.field === 'operation_name');
      expect(opFilter).toEqual({
        field: 'operation_name',
        operator: 'matches',
        value: 'graphql*'
      });
    });

    it('should extract http request operation pattern', async () => {
      const intent = await parser.parse('Count http requests for service-name');

      const opFilter = intent.filters.find(f => f.field === 'operation_name');
      expect(opFilter).toEqual({
        field: 'operation_name',
        operator: 'matches',
        value: 'http.request'
      });
    });

    it('should extract servlet request operation pattern', async () => {
      const intent = await parser.parse('Show servlet requests');

      const opFilter = intent.filters.find(f => f.field === 'operation_name');
      expect(opFilter).toEqual({
        field: 'operation_name',
        operator: 'matches',
        value: 'servlet.request'
      });
    });

    it('should extract custom operation pattern from operation: syntax', async () => {
      const intent = await parser.parse('Find operation:custom.* errors');

      const opFilter = intent.filters.find(f => f.field === 'operation_name');
      expect(opFilter).toEqual({
        field: 'operation_name',
        operator: 'matches',
        value: 'custom.*'
      });
    });
  });

  describe('Error Rate Entity Detection', () => {
    it('should detect error_rate entity from "error rate" phrase', async () => {
      const intent = await parser.parse('Check graphql operation error rate for mcu-claims-aggregate-api');

      expect(intent.entity).toBe('error_rate');
    });

    it('should distinguish error_rate from error', async () => {
      const intent1 = await parser.parse('Find error rate');
      expect(intent1.entity).toBe('error_rate');

      const intent2 = await parser.parse('Find errors');
      expect(intent2.entity).toBe('error');
    });

    it('should extract both operation pattern and error_rate for user query', async () => {
      const intent = await parser.parse('Check graphql operation error rate for mcu-claims-aggregate-api in navigation-prod-3');

      expect(intent.entity).toBe('error_rate');

      const opFilter = intent.filters.find(f => f.field === 'operation_name');
      expect(opFilter?.value).toBe('graphql*');

      const serviceFilter = intent.filters.find(f => f.field === 'service');
      expect(serviceFilter?.value).toBe('mcu-claims-aggregate-api');

      const envFilter = intent.filters.find(f => f.field === 'env');
      expect(envFilter?.value).toBe('navigation-prod-3');
    });
  });
});
