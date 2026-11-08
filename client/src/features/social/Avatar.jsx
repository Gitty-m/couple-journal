import { socialApi } from '../../api/social.api.js';
import Icon from '../../components/common/Icon.jsx';

const SIZES = { xs: 24, sm: 36, md: 56, lg: 96 };

/** Glowing gradients for profiles without a picture; the handle picks one, so a profile keeps its color. */
const FALLBACKS = [
  'linear-gradient(135deg, #ff7a9c, #e0479e)',
  'linear-gradient(135deg, #ffc46b, #ff7f5c)',
  'linear-gradient(135deg, #a78bfa, #6d4df2)',
  'linear-gradient(135deg, #3ef0cf, #2b9dff)',
  'linear-gradient(135deg, #ff7ab8, #c048e0)',
  'linear-gradient(135deg, #6fb6ff, #6d4df2)',
];

function colorFor(text = '') {
  let hash = 0;
  for (const ch of text) hash = (hash * 31 + ch.codePointAt(0)) >>> 0;
  return FALLBACKS[hash % FALLBACKS.length];
}

/**
 * A profile's picture, or its first letter on a gradient. ring: 'unseen' (new stories), 'seen', 'own' (our
 * stories), or none. A <span>, so it can sit inside buttons and links.
 */
export default function Avatar({ profile, size = 'sm', ring = 'none' }) {
  const initial = [...(profile?.displayName?.trim() || '?')][0];
  return (
    <span className={`avatar ring-${ring}`} style={{ '--size': `${SIZES[size]}px` }}>
      {profile?.avatarPhotoId ? (
        <img src={socialApi.photoUrl(profile.avatarPhotoId)} alt="" loading="lazy" />
      ) : (
        <span className="avatar-letter" style={{ background: colorFor(profile?.handle) }} aria-hidden="true">
          {initial}
        </span>
      )}
      {size === 'lg' && profile?.kind === 'couple' && (
        <span className="avatar-badge" aria-label="פרופיל זוגי">
          <Icon name="heart" size={15} filled />
        </span>
      )}
    </span>
  );
}
