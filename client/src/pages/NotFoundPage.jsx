import { Link } from 'react-router-dom';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import AuthLayout from '../components/auth/AuthLayout.jsx';

export default function NotFoundPage() {
  useDocumentTitle('הדף לא נמצא');
  return (
    <AuthLayout title="הדף לא נמצא" subtitle="אולי הוא יצא לדייט">
      <Link to="/" className="btn block">
        חזרה לבית
      </Link>
    </AuthLayout>
  );
}
