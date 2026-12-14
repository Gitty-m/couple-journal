/** The mark: two people, two strips of paper, and the heart they make where they cross. Also in public/favicon.svg. */
export default function Logo({ size = 34 }) {
  return (
    <svg className="logo" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <g transform="translate(32 57) rotate(-135)">
        <path fill="#f4876f" d="M0 0V30a15 15 0 0 0 30 0V0z" />
        <path fill="#cf3219" d="M0 0H30a15 15 0 0 1 0 30H0z" />
        <path fill="#8f1d0c" d="M0 0H30V30H0z" />
      </g>
    </svg>
  );
}
