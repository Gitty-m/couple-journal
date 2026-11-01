import { Route, Routes } from 'react-router-dom';
import { GuestOnly, RequireAuth } from './guards.jsx';
import AppLayout from '../components/layout/AppLayout.jsx';
import LoginPage from '../pages/LoginPage.jsx';
import RegisterPage from '../pages/RegisterPage.jsx';
import WelcomePage from '../pages/WelcomePage.jsx';
import HomePage from '../pages/HomePage.jsx';
import EventsPage from '../pages/EventsPage.jsx';
import MemoriesPage from '../pages/MemoriesPage.jsx';
import PhotoImportPage from '../pages/PhotoImportPage.jsx';
import IdeasPage from '../pages/IdeasPage.jsx';
import MorePage from '../pages/MorePage.jsx';
import CouplePage from '../pages/CouplePage.jsx';
import SettingsPage from '../pages/SettingsPage.jsx';
import NotFoundPage from '../pages/NotFoundPage.jsx';

export default function AppRouter() {
  return (
    <Routes>
      <Route element={<GuestOnly />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      <Route element={<RequireAuth />}>
        <Route path="/welcome" element={<WelcomePage />} />
        <Route element={<AppLayout />}>
          <Route index element={<HomePage />} />
          <Route path="/events" element={<EventsPage />} />
          <Route path="/memories" element={<MemoriesPage />} />
          <Route path="/memories/import" element={<PhotoImportPage />} />
          <Route path="/ideas" element={<IdeasPage />} />
          <Route path="/more" element={<MorePage />} />
          <Route path="/couple" element={<CouplePage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
