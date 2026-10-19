import { useId } from 'react';

export default function Logo({ size = 34 }) {
  const gradientId = useId();
  return (
    <svg className="logo" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f59aa5" />
          <stop offset="1" stopColor="#e8657a" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${gradientId})`}
        d="M32 56s-20-12.4-20-28.2C12 19.6 18 14 25 14c3.4 0 5.6 1.6 7 3.6C33.4 15.6 35.6 14 39 14c7 0 13 5.6 13 13.8C52 43.6 32 56 32 56z"
      />
      <path d="M24 24a5 5 0 0 1 5-5" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".9" />
    </svg>
  );
}
