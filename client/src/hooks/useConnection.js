import { useSyncExternalStore } from 'react';
import { connection } from '../api/connection.js';

/** Whether the server can be reached. */
export function useConnection() {
  return useSyncExternalStore(connection.subscribe, connection.isOnline);
}
