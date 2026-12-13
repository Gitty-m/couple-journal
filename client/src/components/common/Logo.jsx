import { useId } from 'react';

/** The mark: a heart in rose fading to violet, with a small highlight. */
export default function Logo({ size = 34 }) {
  // Each logo needs its own gradient id: several can be on the page at once.
  const gradient = useId();
  return (
    <svg className="logo" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id={gradient} x1="10" y1="12" x2="54" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ef7598" />
          <stop offset=".52" stopColor="#c95fb8" />
          <stop offset="1" stopColor="#8b62d8" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${gradient})`}
        d="M32 56s-20-12.4-20-28.2C12 19.6 18 14 25 14c3.4 0 5.6 1.6 7 3.6C33.4 15.6 35.6 14 39 14c7 0 13 5.6 13 13.8C52 43.6 32 56 32 56z"
      />
      <path
        d="M19 26a7 7 0 0 1 7-7"
        fill="none"
        stroke="#fff"
        strokeOpacity=".55"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}
