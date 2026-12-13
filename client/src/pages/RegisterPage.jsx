import { Link } from 'react-router-dom';
import AuthLayout from '../components/auth/AuthLayout.jsx';
import AuthForm from '../components/auth/AuthForm.jsx';

export default function RegisterPage() {
  return (
    <AuthLayout
      title="היומן הזוגי שלכם"
      subtitle="הרשמה בשניות, ואת השאר ממלאים אחר כך"
      footer={
        <>
          כבר רשומים? <Link to="/login">התחברות</Link>
        </>
      }
    >
      <AuthForm mode="register" />
    </AuthLayout>
  );
}
