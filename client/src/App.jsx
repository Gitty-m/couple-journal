import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { SpaceProvider } from './context/SpaceContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import AppRouter from './router/AppRouter.jsx';

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <SpaceProvider>
            <AppRouter />
          </SpaceProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
