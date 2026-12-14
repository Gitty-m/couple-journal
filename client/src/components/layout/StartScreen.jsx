import { useCallback, useState } from 'react';
import LoadingScreen from '../common/LoadingScreen.jsx';
import LoadStatus from '../common/LoadStatus.jsx';

/** Before the app can open: the logo while it's on its way, and what to do when it can't be reached. */
export default function StartScreen({ error, onRetry }) {
  const [loading, setLoading] = useState(false);
  const reload = useCallback(() => {
    setLoading(true);
    Promise.resolve(onRetry()).finally(() => setLoading(false));
  }, [onRetry]);

  if (!error) return <LoadingScreen />;
  return (
    <main className="crash-page">
      <LoadStatus of={{ data: null, error, loading, reload }} title="היומן לא נטען" asPage />
    </main>
  );
}
