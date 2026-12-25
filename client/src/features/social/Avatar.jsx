import { socialApi } from '../../api/social.api.js';
import Icon from '../../components/common/Icon.jsx';

const SIZES = { xs: 24, sm: 36, md: 56, lg: 96 };

/** Colors for profiles without a picture, each with white letters at 4.5:1 or more; the handle picks one, so a
 * profile keeps its color. */
const FALLBACKS = ['#d63a5c', '#a85a00', '#0f6e6a', '#1f6f86', '#a13d7a', '#3d7a3a'];

function colorFor(text = '') {
  let hash = 0;
  for (const ch of text) hash = (hash * 31 + ch.codePointAt(0)) >>> 0;
  return FALLBACKS[hash % FALLBACKS.length];
}

/**
 * A couple's shared profile as one of its two, who wrote or is writing: their own first letter, not the couple's
 * picture. Any other profile stays as it is.
 */
export function asWriter(profile, writer) {
  if (!writer?.name || profile?.kind !== 'couple') return profile;
  return { displayName: writer.name, handle: writer.name };
}

/**
 * A profile's picture, or its first letter on a color. ring: 'unseen' (new stories), 'seen', 'own' (our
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
        <span className="avatar-badge" role="img" aria-label="פרופיל זוגי">
          <Icon name="heart" size={15} filled />
        </span>
      )}
    </span>
  );
}
