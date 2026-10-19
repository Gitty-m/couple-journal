import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/auth/AuthLayout.jsx';
import ProfileForm from '../features/profile/ProfileForm.jsx';

/** Shown right after signup. Everything here is optional and can be skipped. */
export default function WelcomePage() {
  const navigate = useNavigate();
  const goHome = () => navigate('/', { replace: true });

  return (
    <AuthLayout title="נעים להכיר! 💕" subtitle="עוד כמה פרטים קטנים כדי שהיומן יהיה שלכם">
      <ProfileForm submitLabel="בואו נתחיל" onSaved={goHome}>
        <Link to="/" replace className="link-btn skip">
          אדלג בינתיים
        </Link>
      </ProfileForm>
    </AuthLayout>
  );
}
