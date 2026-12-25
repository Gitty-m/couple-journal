import { useEffect } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useSpace } from '../context/SpaceContext.jsx';
import { useConfirm } from '../context/ConfirmContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useSubmit } from '../hooks/useSubmit.js';
import { UNSAVED_HERE, hasUnsavedHere } from '../utils/unsavedHere.js';
import ErrorMessage from '../components/common/ErrorMessage.jsx';
import PageHeader from '../components/common/PageHeader.jsx';
import BackupCard from '../features/account/BackupCard.jsx';
import DeleteAccountCard from '../features/account/DeleteAccountCard.jsx';
import DevicesCard from '../features/account/DevicesCard.jsx';
import ExportCard from '../features/account/ExportCard.jsx';
import RestoreCard from '../features/account/RestoreCard.jsx';
import PasswordCard from '../features/account/PasswordCard.jsx';
import RecoveryCodeCard from '../features/account/RecoveryCodeCard.jsx';
import ThemeSetting from '../features/appearance/ThemeSetting.jsx';
import HebrewDatesSetting from '../features/calendar/HebrewDatesSetting.jsx';
import DisconnectCard from '../features/couple/DisconnectCard.jsx';
import LeavingNotice from '../features/couple/LeavingNotice.jsx';
import LockCard from '../features/lock/LockCard.jsx';
import ProfileForm from '../features/profile/ProfileForm.jsx';
import RemindersCard from '../features/reminders/RemindersCard.jsx';

/** One group of the settings, on a page of its own (the menu is SettingsPage). */
export default function SettingsSectionPage() {
  const { section } = useParams();
  const { hash } = useLocation();
  const { coupleSpace } = useSpace();

  // A link to one part (/settings/data#backup) opens there.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
    else window.scrollTo(0, 0);
  }, [hash, section]);

  const page = {
    account: { title: 'הפרופיל והחשבון', body: <AccountSection /> },
    device: {
      title: 'במכשיר הזה',
      body: (
        <>
          <LockCard />
          <RemindersCard />
          <ThemeSetting />
          <HebrewDatesSetting />
        </>
      ),
    },
    data: {
      title: 'עותק וגיבוי',
      body: (
        <>
          <LeavingNotice />
          <ExportCard />
          <RestoreCard />
          <BackupCard />
        </>
      ),
    },
    leaving: {
      title: coupleSpace ? 'ניתוק ומחיקה' : 'מחיקת החשבון',
      body: (
        <>
          {coupleSpace && <DisconnectCard />}
          <DeleteAccountCard />
        </>
      ),
    },
  }[section];
  if (!page) return <Navigate to="/settings" replace />;

  return (
    <div className="narrow settings-section">
      <PageHeader title={page.title} backTo="/settings" />
      {page.body}
    </div>
  );
}

function AccountSection() {
  const { user, logout } = useAuth();
  const showToast = useToast();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const everywhere = useSubmit(async () => {
    await logout({ everywhere: true });
    navigate('/login', { replace: true });
  });
  const askEverywhere = async () => {
    const yes = await confirm({
      title: 'להתנתק מכל המכשירים?',
      body: `כל טלפון ומחשב שמחובר לחשבון הזה יצטרך להתחבר מחדש, גם זה.${hasUnsavedHere(user.id) ? ` ${UNSAVED_HERE}` : ''}`,
      confirmLabel: 'התנתקות מכולם',
    });
    if (yes) everywhere.run();
  };

  return (
    <>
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
          <RecoveryCodeCard />
          <DevicesCard />
          <button type="button" className="btn ghost" disabled={everywhere.pending} onClick={askEverywhere}>
            התנתקות מכל המכשירים
          </button>
          <ErrorMessage error={everywhere.error} />
        </div>
      </section>
    </>
  );
}
