import { Link, useLocation } from 'react-router-dom';
import AuthLayout from '../components/auth/AuthLayout.jsx';
import AuthForm from '../components/auth/AuthForm.jsx';
import { isInvited } from '../components/auth/isInvited.js';

export default function LoginPage() {
  const location = useLocation();
  const invited = isInvited(location);
  return (
    <AuthLayout
      title="שמחים שחזרת"
      subtitle={invited ? 'הוזמנתם ליומן זוגי. נכנסים, ומצטרפים אליו' : 'התחברות ליומן שלכם'}
      footer={
        <>
          פעם ראשונה?{' '}
          <Link to="/register" state={location.state}>
            הרשמה
          </Link>
        </>
      }
    >
      <AuthForm mode="login" />
      <p className="auth-forgot">
        <Link to="/recover">שכחתי סיסמה</Link>
      </p>
    </AuthLayout>
  );
}
