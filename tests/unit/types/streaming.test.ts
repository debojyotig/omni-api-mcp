import {
  StreamEventType,
  StreamEventBuilder,
  StartedEvent,
  ProgressEvent,
  PartialResultEvent,
  CompletedEvent,
  ErrorEvent,
} from '../../../src/types/streaming';

describe('Streaming Types', () => {
  describe('StreamEventBuilder', () => {
    let builder: StreamEventBuilder;
    const traceId = 'test-trace-123';

    beforeEach(() => {
      builder = new StreamEventBuilder(traceId);
    });

    describe('started()', () => {
      it('should create started event', () => {
        const event = builder.started('testOperation', 5);

        expect(event.type).toBe(StreamEventType.STARTED);
        expect(event.operation).toBe('testOperation');
        expect(event.totalSteps).toBe(5);
        expect(event.traceId).toBe(traceId);
        expect(event.timestamp).toBeDefined();
      });

      it('should create started event without totalSteps', () => {
        const event = builder.started('testOperation');

        expect(event.type).toBe(StreamEventType.STARTED);
        expect(event.operation).toBe('testOperation');
        expect(event.totalSteps).toBeUndefined();
      });
    });

    describe('progress()', () => {
      it('should create progress event with percentage', () => {
        const event = builder.progress(3, 10, 'Processing item 3');

        expect(event.type).toBe(StreamEventType.PROGRESS);
        expect(event.currentStep).toBe(3);
        expect(event.totalSteps).toBe(10);
        expect(event.message).toBe('Processing item 3');
        expect(event.percentComplete).toBe(30);
        expect(event.traceId).toBe(traceId);
      });

      it('should calculate percentage correctly', () => {
        const event1 = builder.progress(1, 4, 'Step 1');
        expect(event1.percentComplete).toBe(25);

        const event2 = builder.progress(2, 4, 'Step 2');
        expect(event2.percentComplete).toBe(50);

        const event3 = builder.progress(4, 4, 'Step 4');
        expect(event3.percentComplete).toBe(100);
      });

      it('should round percentage to nearest integer', () => {
        const event = builder.progress(1, 3, 'Step 1 of 3');
        expect(event.percentComplete).toBe(33); // 33.33... rounded to 33
      });
    });

    describe('partial()', () => {
      it('should create partial result event', () => {
        const data = { foo: 'bar', count: 42 };
        const event = builder.partial(data, 'Found result');

        expect(event.type).toBe(StreamEventType.PARTIAL);
        expect(event.data).toEqual(data);
        expect(event.message).toBe('Found result');
        expect(event.traceId).toBe(traceId);
      });

      it('should create partial result event without message', () => {
        const data = { result: 'test' };
        const event = builder.partial(data);

        expect(event.type).toBe(StreamEventType.PARTIAL);
        expect(event.data).toEqual(data);
        expect(event.message).toBeUndefined();
      });

      it('should handle different data types', () => {
        const stringEvent = builder.partial('string result');
        expect(stringEvent.data).toBe('string result');

        const numberEvent = builder.partial(123);
        expect(numberEvent.data).toBe(123);

        const arrayEvent = builder.partial([1, 2, 3]);
        expect(arrayEvent.data).toEqual([1, 2, 3]);
      });
    });

    describe('completed()', () => {
      it('should create completed event', () => {
        const result = { success: true, items: 10 };
        const event = builder.completed(result, 1500, 'Operation completed');

        expect(event.type).toBe(StreamEventType.COMPLETED);
        expect(event.result).toEqual(result);
        expect(event.duration).toBe(1500);
        expect(event.summary).toBe('Operation completed');
        expect(event.traceId).toBe(traceId);
      });

      it('should create completed event without summary', () => {
        const result = { done: true };
        const event = builder.completed(result, 1000);

        expect(event.type).toBe(StreamEventType.COMPLETED);
        expect(event.result).toEqual(result);
        expect(event.duration).toBe(1000);
        expect(event.summary).toBeUndefined();
      });
    });

    describe('error()', () => {
      it('should create error event from Error object', () => {
        const error = new Error('Something went wrong');
        const event = builder.error(error, 'TEST_ERROR');

        expect(event.type).toBe(StreamEventType.ERROR);
        expect(event.error.message).toBe('Something went wrong');
        expect(event.error.code).toBe('TEST_ERROR');
        expect(event.error.details).toBeDefined();
        expect(event.traceId).toBe(traceId);
      });

      it('should create error event from string', () => {
        const event = builder.error('Simple error message', 'SIMPLE_ERROR');

        expect(event.type).toBe(StreamEventType.ERROR);
        expect(event.error.message).toBe('Simple error message');
        expect(event.error.code).toBe('SIMPLE_ERROR');
        expect(event.error.details).toBeUndefined();
      });

      it('should create error event without code', () => {
        const error = new Error('Error without code');
        const event = builder.error(error);

        expect(event.type).toBe(StreamEventType.ERROR);
        expect(event.error.message).toBe('Error without code');
        expect(event.error.code).toBeUndefined();
      });
    });

    describe('traceId correlation', () => {
      it('should include traceId in all events', () => {
        const started = builder.started('op');
        const progress = builder.progress(1, 2, 'msg');
        const partial = builder.partial('data');
        const completed = builder.completed('result', 100);
        const error = builder.error('err');

        expect(started.traceId).toBe(traceId);
        expect(progress.traceId).toBe(traceId);
        expect(partial.traceId).toBe(traceId);
        expect(completed.traceId).toBe(traceId);
        expect(error.traceId).toBe(traceId);
      });

      it('should work without traceId', () => {
        const builderNoTrace = new StreamEventBuilder();
        const event = builderNoTrace.started('op');

        expect(event.traceId).toBeUndefined();
      });
    });

    describe('timestamp', () => {
      it('should include ISO timestamp in all events', () => {
        const started = builder.started('op');
        const isoRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

        expect(started.timestamp).toMatch(isoRegex);
      });

      it('should have different timestamps for events created at different times', async () => {
        const event1 = builder.started('op1');
        await new Promise((resolve) => setTimeout(resolve, 10));
        const event2 = builder.started('op2');

        expect(event1.timestamp).not.toBe(event2.timestamp);
      });
    });
  });

  describe('StreamEventType enum', () => {
    it('should have correct values', () => {
      expect(StreamEventType.STARTED).toBe('started');
      expect(StreamEventType.PROGRESS).toBe('progress');
      expect(StreamEventType.PARTIAL).toBe('partial');
      expect(StreamEventType.COMPLETED).toBe('completed');
      expect(StreamEventType.ERROR).toBe('error');
    });
  });
});
