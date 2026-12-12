import TrackingViewHeartbeatQueue from '../../sources/queues/TrackingViewHeartbeatQueue';
import enqueueWithRetry from '../../sources/queues/enqueueWithRetry';
import requireEnqueueResult from '../../sources/queues/requireEnqueueResult';

export default async function pushToHeartbeatQueue(input): Promise<any> {
  const item = {
    ...input,
    created: new Date(),
  };
  const jobId = `trackingHeartbeat_${input.viewId}_${input.time}_${Date.now()}`;
  const options = {
    jobId,
    removeOnComplete: true,
    removeOnFail: 2,
  };
  const result = await enqueueWithRetry(
    () => TrackingViewHeartbeatQueue.add(jobId, item, options),
    {
      label: 'views.pushToHeartbeatQueue',
      input,
    }
  );
  return requireEnqueueResult(result, 'views.pushToHeartbeatQueue');
}
