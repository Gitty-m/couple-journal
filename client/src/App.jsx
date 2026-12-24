import { BrowserRouter } from 'react-router-dom';
import ErrorBoundary from './components/common/ErrorBoundary.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { HebrewCalendarProvider } from './context/HebrewCalendarContext.jsx';
import { SpaceProvider } from './context/SpaceContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import UpdateBar from './components/layout/UpdateBar.jsx';
import LockGate from './features/lock/LockGate.jsx';
import AppRouter from './router/AppRouter.jsx';

export default function App() {
  return (
    <ErrorBoundary fullPage>
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider>
            <SpaceProvider>
              <HebrewCalendarProvider>
                <LockGate>
                  <AppRouter />
                </LockGate>
                <UpdateBar />
              </HebrewCalendarProvider>
            </SpaceProvider>
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
