import { Link } from 'react-router-dom';
import AuthLayout from '../components/auth/AuthLayout.jsx';
import AuthForm from '../components/auth/AuthForm.jsx';

export default function LoginPage() {
  return (
    <AuthLayout
      title="שמחים שחזרת"
      subtitle="התחברות ליומן שלכם"
      footer={
        <>
          פעם ראשונה? <Link to="/register">הרשמה</Link>
        </>
      }
    >
      <AuthForm mode="login" />
    </AuthLayout>
  );
}
