import { randomBytes } from 'crypto';
import TrackingClickQueue from '../../sources/queues/TrackingClickQueue';
import enqueueWithRetry from '../../sources/queues/enqueueWithRetry';
import requireEnqueueResult from '../../sources/queues/requireEnqueueResult';

export default async function pushToQueue(input) {
  const item = {
    ...input,
    created: new Date(),
  };
  const jobId = `trackingClick-${Date.now()}-${input.blogId}-${randomBytes(4).toString('hex')}`;
  const options = {
    jobId,
    removeOnComplete: true,
    removeOnFail: 2,
  };
  const result = await enqueueWithRetry(
    () => TrackingClickQueue.add(`item-${jobId}`, item, options),
    {
      label: 'clicks.pushToQueue',
      input,
    }
  );
  return requireEnqueueResult(result, 'clicks.pushToQueue');
}
