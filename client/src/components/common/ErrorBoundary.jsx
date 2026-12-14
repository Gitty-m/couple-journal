import { Component } from 'react';
import { problemUrl } from '../../features/problems/problemDetails.js';
import { lastError } from '../../utils/lastError.js';
import EmptyState from './EmptyState.jsx';

/**
 * Shows a way out when something inside fails to render, instead of an empty page (React takes everything down with
 * it). A new `resetKey` (e.g. another page) tries again. `fullPage`: around the whole app, with no layout to sit in.
 * React itself writes the error to the console.
 */
export default class ErrorBoundary extends Component {
  state = { failed: false, resetKey: this.props.resetKey };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    lastError.remember(lastError.placeOf(error));
    this.forceUpdate(); // The link below says which error it was
  }

  static getDerivedStateFromProps({ resetKey }, state) {
    return resetKey === state.resetKey ? null : { failed: false, resetKey };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const notice = (
      <EmptyState icon="heart" card>
        <h2 className="empty-title">משהו השתבש</h2>
        <p>הדף לא נטען כמו שצריך. המידע שלכם שמור.</p>
        <div className="crash-actions">
          <button type="button" className="btn small" onClick={() => window.location.reload()}>
            לרענן את הדף
          </button>
          {/* A real load, not a <Link>: it starts clean, and works outside the router too */}
          <a href="/" className="btn small ghost">
            לדף הבית
          </a>
        </div>
        <a href={problemUrl()} className="link-btn crash-report">
          לדווח על הבעיה
        </a>
      </EmptyState>
    );
    return this.props.fullPage ? <main className="crash-page">{notice}</main> : notice;
  }
}
