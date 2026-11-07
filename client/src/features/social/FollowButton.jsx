import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { followsApi } from '../../api/follows.api.js';
import { useSocial } from '../../context/SocialContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';

/** Follow / unfollow a profile as the current journal's profile. Signed out, it invites to join. */
export default function FollowButton({ profile, onChange, small = false }) {
  const social = useSocial();
  const location = useLocation();
  const showToast = useToast();
  const [following, setFollowing] = useState(profile.isFollowing);
  const [pending, setPending] = useState(false);

  useEffect(() => setFollowing(profile.isFollowing), [profile.isFollowing]);

  const className = `btn${following ? ' ghost' : ''}${small ? ' small' : ''}`;
  if (!social) {
    return (
      <Link className={className} to="/register" state={{ from: location }}>
        מעקב
      </Link>
    );
  }
  if (profile.isMine) return null;

  const toggle = async () => {
    const next = !following;
    setFollowing(next);
    setPending(true);
    try {
      await (next ? followsApi.follow : followsApi.unfollow)(social.spaceId, profile.id);
      onChange?.(next);
    } catch (err) {
      setFollowing(!next);
      showToast(err.message);
    } finally {
      setPending(false);
    }
  };

  return (
    <button type="button" className={className} disabled={pending} aria-pressed={following} onClick={toggle}>
      {following ? 'במעקב ✓' : 'מעקב'}
    </button>
  );
}
