import { useEffect } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useConfirm } from '../context/ConfirmContext.jsx';
import { useSpace } from '../context/SpaceContext.jsx';
import { useSubmit } from '../hooks/useSubmit.js';
import { UNSAVED_HERE, hasUnsavedHere } from '../utils/unsavedHere.js';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import PageHeader from '../components/common/PageHeader.jsx';
import { DOCUMENTS } from '../features/documents/documents.js';
import { problemUrl } from '../features/problems/problemDetails.js';
import { useAppLock } from '../features/lock/LockGate.jsx';
import MenuRow from '../features/settings/MenuRow.jsx';
import { SECTION_OF_PART } from '../features/settings/settingsSections.js';
import { TRASH_DAYS } from '../constants/limits.js';

const SIGN_OUT_ANYWAY = {
  title: 'להתנתק בלי לשמור?',
  body: UNSAVED_HERE,
  confirmLabel: 'להתנתק ולמחוק',
  cancelLabel: 'להישאר',
  tone: 'danger',
};

/**
 * The settings, as a short menu: each group opens on a page of its own (SettingsSectionPage), so nothing here needs a
 * long scroll. Signing out stays here, where people look for it.
 */
export default function SettingsPage() {
  const { user, logout } = useAuth();
  const { coupleSpace } = useSpace();
  const { settings: lock } = useAppLock();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { hash } = useLocation();

  const signOut = useSubmit(async () => {
    if (hasUnsavedHere(user.id) && !(await confirm(SIGN_OUT_ANYWAY))) return;
    await logout();
    navigate('/login', { replace: true });
  });

  // An older link to one part (/settings#export) opens the page that has it now.
  const section = SECTION_OF_PART[hash.slice(1)];
  useEffect(() => {
    if (!section) window.scrollTo(0, 0);
  }, [section]);
  if (section) return <Navigate to={`/settings/${section}${hash}`} replace />;

  return (
    <div className="narrow settings-menu">
      <PageHeader title="הגדרות" backTo="/more" />

      <div className="list grouped menu-list">
        <MenuRow to="/settings/account" icon="user" title="הפרופיל והחשבון" sub={user.email} />
        <MenuRow
          to="/settings/device"
          icon="lock"
          title="במכשיר הזה"
          sub={`${lock ? 'נעול בקוד' : 'בלי נעילה'} · תזכורות, מראה ולוח השנה`}
        />
        <MenuRow to="/settings/data" icon="download" title="עותק וגיבוי" sub="להוריד את היומן לשמירה, וגיבוי יומי" />
      </div>

      <h2 className="section-title">הפעילות והסל</h2>
      <div className="list grouped menu-list">
        <MenuRow to="/activity" icon="clock" title="הפעילות שלי" sub="מה שצפית, אהבת, שיתפת ושמרת. רק לעיניך" />
        <MenuRow to="/trash" icon="trash" title="סל המחזור" sub={`מה שנמחק, לשחזור במשך ${TRASH_DAYS} יום`} />
      </div>

      <h2 className="section-title">עזרה ומסמכים</h2>
      <div className="list grouped menu-list">
        <MenuRow to={problemUrl('/settings')} icon="alert" title="דיווח על בעיה" sub="משהו לא עובד או לא ברור" />
        {DOCUMENTS.map(([path, title, icon]) => (
          <MenuRow key={path} to={path} icon={icon} title={title} />
        ))}
      </div>

      <div className="list grouped menu-list settings-leave">
        <MenuRow
          to="/settings/leaving"
          icon="ban"
          title={coupleSpace ? 'ניתוק ומחיקה' : 'מחיקת החשבון'}
          sub={coupleSpace ? 'ניתוק היומן הזוגי, או מחיקת החשבון' : 'החשבון והיומן האישי, לתמיד'}
          tone="danger-row"
        />
      </div>

      <button type="button" className="btn ghost block" disabled={signOut.pending} onClick={() => signOut.run()}>
        התנתקות
      </button>
      <ErrorMessage error={signOut.error} />
    </div>
  );
}
