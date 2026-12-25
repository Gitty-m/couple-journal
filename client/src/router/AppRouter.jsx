import { Route, Routes } from 'react-router-dom';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { useScrollPosition } from '../hooks/useScrollPosition.js';
import { GuestOnly, RequireAuth, SignedInOrPublic } from './guards.jsx';
import AppLayout from '../components/layout/AppLayout.jsx';
import LoginPage from '../pages/LoginPage.jsx';
import RecoverPage from '../pages/RecoverPage.jsx';
import RegisterPage from '../pages/RegisterPage.jsx';
import WelcomePage from '../pages/WelcomePage.jsx';
import HomePage from '../pages/HomePage.jsx';
import EventsPage from '../pages/EventsPage.jsx';
import MemoriesPage from '../pages/MemoriesPage.jsx';
import YearBookPage from '../pages/YearBookPage.jsx';
import MemoryViewPage from '../pages/MemoryViewPage.jsx';
import PhotoImportPage from '../pages/PhotoImportPage.jsx';
import PlacesPage from '../pages/PlacesPage.jsx';
import IdeasPage from '../pages/IdeasPage.jsx';
import SearchPage from '../pages/SearchPage.jsx';
import MorePage from '../pages/MorePage.jsx';
import CouplePage from '../pages/CouplePage.jsx';
import SettingsPage from '../pages/SettingsPage.jsx';
import SettingsSectionPage from '../pages/SettingsSectionPage.jsx';
import ActivityPage from '../pages/ActivityPage.jsx';
import TrashPage from '../pages/TrashPage.jsx';
import FeedPage from '../pages/FeedPage.jsx';
import ProfilePage from '../pages/ProfilePage.jsx';
import MyProfilePage from '../pages/MyProfilePage.jsx';
import ProfileEditPage from '../pages/ProfileEditPage.jsx';
import MemoryPage from '../pages/MemoryPage.jsx';
import NotificationsPage from '../pages/NotificationsPage.jsx';
import PrivacyPage from '../pages/PrivacyPage.jsx';
import ProblemPage from '../pages/ProblemPage.jsx';
import AccessibilityPage from '../pages/AccessibilityPage.jsx';
import PrivacyPolicyPage from '../pages/PrivacyPolicyPage.jsx';
import TermsPage from '../pages/TermsPage.jsx';
import NotFoundPage from '../pages/NotFoundPage.jsx';

export default function AppRouter() {
  useScrollPosition();
  usePageTitle();

  return (
    <Routes>
      <Route element={<GuestOnly />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/recover" element={<RecoverPage />} />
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
          <Route path="/memories/book" element={<YearBookPage />} />
          <Route path="/memories/:id" element={<MemoryViewPage />} />
          <Route path="/places" element={<PlacesPage />} />
          <Route path="/ideas" element={<IdeasPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/more" element={<MorePage />} />
          <Route path="/couple" element={<CouplePage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/settings/:section" element={<SettingsSectionPage />} />
          <Route path="/activity" element={<ActivityPage />} />
          <Route path="/trash" element={<TrashPage />} />
          <Route path="/feed" element={<FeedPage />} />
          <Route path="/profile" element={<MyProfilePage />} />
          <Route path="/profile/edit" element={<ProfileEditPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
        </Route>
      </Route>

      {/* For anyone, and on their own: the problem may be with signing in, or with the app's own frame */}
      <Route path="/problem" element={<ProblemPage />} />
      <Route path="/accessibility" element={<AccessibilityPage />} />
      <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
      <Route path="/terms" element={<TermsPage />} />

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
