/** Refusals that hold for the next uploads too: no room left in the journal or on the disk, or too many at once. */
const STOPPING = new Set(['quota_exceeded', 'disk_full']);

/** Whether the server refused an upload for a reason that holds for the next ones too. */
export const stopsUploads = (error) => STOPPING.has(error?.details?.code) || error?.status === 429;
