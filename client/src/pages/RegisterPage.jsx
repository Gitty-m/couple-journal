import { Link, useLocation } from 'react-router-dom';
import AuthLayout from '../components/auth/AuthLayout.jsx';
import AuthForm from '../components/auth/AuthForm.jsx';
import { isInvited } from '../components/auth/isInvited.js';

export default function RegisterPage() {
  const location = useLocation();
  const invited = isInvited(location);
  return (
    <AuthLayout
      title="היומן הזוגי שלכם"
      subtitle={invited ? 'הוזמנתם ליומן זוגי. נרשמים, ומצטרפים אליו' : 'הרשמה בשניות, ואת השאר ממלאים אחר כך'}
      footer={
        <>
          כבר רשומים?{' '}
          <Link to="/login" state={location.state}>
            התחברות
          </Link>
        </>
      }
    >
      <AuthForm mode="register" />
    </AuthLayout>
  );
}
