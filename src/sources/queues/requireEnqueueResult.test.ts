import requireEnqueueResult from './requireEnqueueResult';

describe('requireEnqueueResult', () => {
  test('returns the enqueue result when present', () => {
    expect(requireEnqueueResult({ id: 'job-1' }, 'views.pushToQueue')).toEqual({
      id: 'job-1',
    });
  });

  test('throws 503 when enqueue failed', () => {
    try {
      requireEnqueueResult(undefined, 'views.pushToQueue');
      throw new Error('expected throw');
    } catch (error: any) {
      expect(error.message).toBe('QUEUE_UNAVAILABLE');
      expect(error.statusCode).toBe(503);
    }
  });
});