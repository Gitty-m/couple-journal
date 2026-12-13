import { useConnection } from '../../hooks/useConnection.js';

/** A slim bar at the top of the page while there's no connection. What was loaded before stays on screen. */
export default function OfflineBar() {
  const online = useConnection();
  return online ? null : (
    <p className="offline-bar" role="status">
      אין חיבור. מוצג מה שנטען קודם.
    </p>
  );
}
