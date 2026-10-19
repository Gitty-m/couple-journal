import Logo from './Logo.jsx';

export default function LoadingScreen() {
  return (
    <div className="loading-screen" aria-busy="true" aria-label="טוען">
      <div className="pulse">
        <Logo size={56} />
      </div>
    </div>
  );
}
