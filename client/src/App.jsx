import { BrowserRouter } from 'react-router-dom';
import ErrorBoundary from './components/common/ErrorBoundary.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { HebrewCalendarProvider } from './context/HebrewCalendarContext.jsx';
import { SpaceProvider } from './context/SpaceContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import AppRouter from './router/AppRouter.jsx';

export default function App() {
  return (
    <ErrorBoundary fullPage>
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider>
            <SpaceProvider>
              <HebrewCalendarProvider>
                <AppRouter />
              </HebrewCalendarProvider>
            </SpaceProvider>
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
