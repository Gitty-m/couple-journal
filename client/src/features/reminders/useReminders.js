import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { isSupported, keepOn } from './pushReminders.js';

/** While someone is signed in: their reminders stay tied to this session, and a tapped one opens its page here. */
export function useReminders() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const userId = user?.id;

  useEffect(() => {
    if (userId) keepOn(userId).catch(() => {}); // Tried again the next time the app opens
  }, [userId]);

  useEffect(() => {
    if (!isSupported()) return undefined;
    const open = (event) => {
      const path = event.data?.type === 'open' && event.data.path;
      // Only a page of the journal: a path, never another address.
      if (typeof path === 'string' && path.startsWith('/') && !path.startsWith('//')) navigate(path);
    };
    navigator.serviceWorker.addEventListener('message', open);
    return () => navigator.serviceWorker.removeEventListener('message', open);
  }, [navigate]);
}
