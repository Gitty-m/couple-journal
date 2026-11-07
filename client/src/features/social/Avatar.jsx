import { socialApi } from '../../api/social.api.js';

const SIZES = { xs: 24, sm: 36, md: 56, lg: 96 };

/** Warm gradients for profiles without a picture; the handle picks one, so a profile keeps its color. */
const FALLBACKS = [
  'linear-gradient(135deg, #f59aa5, #e8657a)',
  'linear-gradient(135deg, #ffcf6f, #f6866a)',
  'linear-gradient(135deg, #7fd3e6, #5b4fc4)',
  'linear-gradient(135deg, #b8f0cf, #2f8f7a)',
  'linear-gradient(135deg, #e9c58a, #a8743a)',
  'linear-gradient(135deg, #d6b8fb, #7a4fd6)',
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
          💑
        </span>
      )}
    </span>
  );
}
