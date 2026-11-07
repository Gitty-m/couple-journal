import { socialApi } from '../../api/social.api.js';
import Icon from '../../components/common/Icon.jsx';

const SIZES = { xs: 24, sm: 36, md: 56, lg: 96 };

/** Muted gradients for profiles without a picture; the handle picks one, so a profile keeps its color. */
const FALLBACKS = [
  'linear-gradient(135deg, #c98b98, #9e3247)',
  'linear-gradient(135deg, #dcc193, #a8844f)',
  'linear-gradient(135deg, #95b4c1, #3f6d86)',
  'linear-gradient(135deg, #adc5b6, #4f7f6a)',
  'linear-gradient(135deg, #bba8cf, #6f5a8f)',
  'linear-gradient(135deg, #cbb4a5, #7d5f52)',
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
