import { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useSpace } from '../context/SpaceContext.jsx';
import { useConfirm } from '../context/ConfirmContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useSubmit } from '../hooks/useSubmit.js';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import BackupCard from '../features/account/BackupCard.jsx';
import ExportCard from '../features/account/ExportCard.jsx';
import PasswordCard from '../features/account/PasswordCard.jsx';
import HebrewDatesSetting from '../features/calendar/HebrewDatesSetting.jsx';
import DisconnectCard from '../features/couple/DisconnectCard.jsx';
import LeavingNotice from '../features/couple/LeavingNotice.jsx';
import DeleteAccountCard from '../features/account/DeleteAccountCard.jsx';
import { DOCUMENTS } from '../features/documents/documents.js';
import { problemUrl } from '../features/problems/problemDetails.js';
import LockCard from '../features/lock/LockCard.jsx';
import RemindersCard from '../features/reminders/RemindersCard.jsx';
import ProfileForm from '../features/profile/ProfileForm.jsx';
import Icon from '../components/common/Icon.jsx';
import PageHeader from '../components/common/PageHeader.jsx';

export default function SettingsPage() {
  const { user, logout } = useAuth();
  const { coupleSpace } = useSpace();
  const showToast = useToast();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { hash } = useLocation();

  // A link to one part of the settings (/settings#export) opens there.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, [hash]);

  const signOut = useSubmit(async () => {
    await logout();
    navigate('/login', { replace: true });
  });
  const everywhere = useSubmit(async () => {
    await logout({ everywhere: true });
    navigate('/login', { replace: true });
  });
  const askEverywhere = async () => {
    const yes = await confirm({
      title: 'להתנתק מכל המכשירים?',
      body: 'כל טלפון ומחשב שמחובר לחשבון הזה יצטרך להתחבר מחדש, גם זה.',
      confirmLabel: 'התנתקות מכולם',
    });
    if (yes) everywhere.run();
  };

  return (
    <>
      <PageHeader title="הגדרות" backTo="/more" />

      <div className="columns">
        <section>
          <h2 className="section-title">הפרופיל שלנו</h2>
          <div className="card">
            <ProfileForm onSaved={() => showToast('נשמר')} />
          </div>
        </section>

        <section>
          <h2 className="section-title">חשבון</h2>
          <div className="card stack">
            <div className="muted">
              מחובר/ת כ־<span dir="ltr">{user.email}</span>
              {user.hasGoogle && ' · דרך Google'}
            </div>
            <PasswordCard />
            <button type="button" className="btn ghost" disabled={signOut.pending} onClick={() => signOut.run()}>
              התנתקות
            </button>
            <ErrorMessage error={signOut.error} />
            <button type="button" className="btn ghost" disabled={everywhere.pending} onClick={askEverywhere}>
              התנתקות מכל המכשירים
            </button>
            <ErrorMessage error={everywhere.error} />
          </div>

          <LockCard />

          <RemindersCard />

          <HebrewDatesSetting />

          <h2 className="section-title">הפעילות והסל</h2>
          <div className="list grouped menu-list">
            <Link to="/activity" className="row">
              <span className="badge">
                <Icon name="clock" size={21} />
              </span>
              <span className="body">
                <span className="title">הפעילות שלי</span>
                <span className="sub">מה שצפית, אהבת, שיתפת ושמרת. רק לעיניך</span>
              </span>
              <Icon name="chevron-left" size={18} className="chevron" />
            </Link>
            <Link to="/trash" className="row">
              <span className="badge">
                <Icon name="trash" size={21} />
              </span>
              <span className="body">
                <span className="title">סל המחזור</span>
                <span className="sub">חוויות, אירועים ותמונות שנמחקו, לשחזור במשך 30 יום</span>
              </span>
              <Icon name="chevron-left" size={18} className="chevron" />
            </Link>
          </div>

          <LeavingNotice />
          <ExportCard />
          <BackupCard />

          <h2 className="section-title">עזרה ומסמכים</h2>
          <div className="list grouped menu-list">
            <Link to={problemUrl('/settings')} className="row">
              <span className="badge">
                <Icon name="alert" size={21} />
              </span>
              <span className="body">
                <span className="title">דיווח על בעיה</span>
                <span className="sub">משהו לא עובד או לא ברור</span>
              </span>
              <Icon name="chevron-left" size={18} className="chevron" />
            </Link>
            {DOCUMENTS.map(([path, title, icon]) => (
              <Link key={path} to={path} className="row">
                <span className="badge">
                  <Icon name={icon} size={21} />
                </span>
                <span className="body">
                  <span className="title">{title}</span>
                </span>
                <Icon name="chevron-left" size={18} className="chevron" />
              </Link>
            ))}
          </div>

          {coupleSpace && <DisconnectCard />}
          <DeleteAccountCard />
        </section>
      </div>
    </>
  );
}
