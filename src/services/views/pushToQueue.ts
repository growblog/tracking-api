import TrackingViewQueue from '../../sources/queues/TrackingViewQueue';
import enqueueWithRetry from '../../sources/queues/enqueueWithRetry';
import requireEnqueueResult from '../../sources/queues/requireEnqueueResult';

export default async function pushToQueue(input): Promise<any> {
  const item = {
    ...input,
    created: new Date(),
  };
  const jobId = `trackingView_${input.blogId}_${input.viewId}_${Date.now()}`;
  const options = {
    jobId,
    removeOnComplete: true,
    removeOnFail: 2,
  };
  const result = await enqueueWithRetry(
    () => TrackingViewQueue.add(jobId, item, options),
    {
      label: 'views.pushToQueue',
      input,
    }
  );
  return requireEnqueueResult(result, 'views.pushToQueue');
}
