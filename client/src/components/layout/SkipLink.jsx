const MAIN_ID = 'main';

/** Goes on the layout's <main>: where <SkipLink> leads. */
export const skipTarget = { id: MAIN_ID, tabIndex: -1 };

/** The first stop of the Tab key, seen only then: past the navigation, to the page itself. */
export default function SkipLink() {
  // Not a real move to #main, which would be a page of its own in the history.
  const skip = (e) => {
    e.preventDefault();
    document.getElementById(MAIN_ID).focus();
  };
  return (
    <a href={`#${MAIN_ID}`} className="btn small skip-link" onClick={skip}>
      דילוג לתוכן
    </a>
  );
}
