import { z } from 'zod';

/** One of the drives GET /backups/drives listed, as it gave it. */
export const backupDriveSchema = z.object({ drive: z.string().min(1).max(260) });
