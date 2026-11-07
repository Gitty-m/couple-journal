/** The mark: a folded-paper heart in the accent color (its colors come from the theme, in global.css). */
export default function Logo({ size = 34 }) {
  return (
    <svg className="logo" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <path
        className="logo-face"
        d="M32 56s-20-12.4-20-28.2C12 19.6 18 14 25 14c3.4 0 5.6 1.6 7 3.6C33.4 15.6 35.6 14 39 14c7 0 13 5.6 13 13.8C52 43.6 32 56 32 56z"
      />
      <path className="logo-fold" d="M32 17.6C33.4 15.6 35.6 14 39 14c7 0 13 5.6 13 13.8C52 43.6 32 56 32 56z" />
    </svg>
  );
}
