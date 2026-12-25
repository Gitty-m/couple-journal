import { useState } from 'react';
import { otherPrompt } from './writingPrompts.js';

/** An idea to write from, under a memory's empty text, with a button for another one. */
export default function WritingPrompt({ id }) {
  const [prompt, setPrompt] = useState(() => otherPrompt(null));
  return (
    <p className="muted hint writing-prompt" id={id}>
      רעיון לכתיבה: {prompt}{' '}
      <button type="button" className="link-btn" onClick={() => setPrompt((shown) => otherPrompt(shown))}>
        רעיון אחר
      </button>
    </p>
  );
}
