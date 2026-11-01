import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import ProfileForm from '../features/profile/ProfileForm.jsx';
import PageHeader from '../components/common/PageHeader.jsx';

export default function SettingsPage() {
  const { user, logout } = useAuth();
  const showToast = useToast();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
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
            <button type="button" className="btn ghost" onClick={handleLogout}>
              התנתקות
            </button>
          </div>
        </section>
      </div>
    </>
  );
}
