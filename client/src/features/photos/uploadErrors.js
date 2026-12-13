/** Whether the server refused an upload for a reason that holds for the next ones too: no room left, or too many at once. */
export const stopsUploads = (error) => error?.details?.code === 'quota_exceeded' || error?.status === 429;
