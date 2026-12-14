import { Link } from 'react-router-dom';
import Icon from '../common/Icon.jsx';
import Logo from '../common/Logo.jsx';
import SkipLink, { skipTarget } from './SkipLink.jsx';

/** A page that opens for anyone, signed in or not, and depends on nothing of the journal: its title and its content. */
export default function PlainPage({ title, children }) {
  return (
    <div className="public-shell">
      <SkipLink />
      <header className="public-bar">
        <Link to="/" className="brand">
          <Logo />
          <span>יומן זוגי</span>
        </Link>
        <Link to="/" className="back-link plain-back">
          ליומן
          <Icon name="chevron-left" size={16} />
        </Link>
      </header>
      <main className="shell public-main plain-page" {...skipTarget}>
        <h1>{title}</h1>
        {children}
      </main>
    </div>
  );
}
