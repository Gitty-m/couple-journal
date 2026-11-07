import { Route, Routes } from 'react-router-dom';
import { GuestOnly, RequireAuth, SignedInOrPublic } from './guards.jsx';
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
import FeedPage from '../pages/FeedPage.jsx';
import ProfilesPage from '../pages/ProfilesPage.jsx';
import ProfilePage from '../pages/ProfilePage.jsx';
import MyProfilePage from '../pages/MyProfilePage.jsx';
import ProfileEditPage from '../pages/ProfileEditPage.jsx';
import MemoryPage from '../pages/MemoryPage.jsx';
import NotificationsPage from '../pages/NotificationsPage.jsx';
import PrivacyPage from '../pages/PrivacyPage.jsx';
import NotFoundPage from '../pages/NotFoundPage.jsx';

export default function AppRouter() {
  return (
    <Routes>
      <Route element={<GuestOnly />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      {/* Shared links: they open for anyone the content is shared with, signed in or not */}
      <Route element={<SignedInOrPublic />}>
        <Route path="/u/:handle" element={<ProfilePage />} />
        <Route path="/m/:id" element={<MemoryPage />} />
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
          <Route path="/feed" element={<FeedPage />} />
          <Route path="/profiles" element={<ProfilesPage />} />
          <Route path="/profile" element={<MyProfilePage />} />
          <Route path="/profile/edit" element={<ProfileEditPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
