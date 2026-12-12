/**
 * Tracking must not return success when the queue job was discarded.
 */
export default function requireEnqueueResult<T>(
  result: T | undefined,
  label: string
): T {
  if (result === undefined) {
    const error: any = new Error('QUEUE_UNAVAILABLE');
    error.statusCode = 503;
    error.description = `${label} unavailable`;
    throw error;
  }
  return result;
}