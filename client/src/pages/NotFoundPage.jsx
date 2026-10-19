import { Link } from 'react-router-dom';
import AuthLayout from '../components/auth/AuthLayout.jsx';

export default function NotFoundPage() {
  return (
    <AuthLayout title="הדף לא נמצא" subtitle="אולי הוא יצא לדייט 😉">
      <Link to="/" className="btn block">
        חזרה לבית
      </Link>
    </AuthLayout>
  );
}
