import Logo from '../common/Logo.jsx';

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="auth fade-in">
      <div className="card">
        <div className="head">
          <Logo size={64} />
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {children}
        {footer && <div className="switch">{footer}</div>}
      </div>
    </div>
  );
}
