import { useState } from 'react';
import { THEMES, readTheme, saveTheme } from './theme.js';

/** Light, dark, or like the device: changes at once, on this device only. */
export default function ThemeSetting() {
  const [choice, setChoice] = useState(readTheme);
  const choose = (value) => {
    setChoice(value);
    saveTheme(value);
  };
  return (
    <section>
      <h2 className="section-title" id="theme-title">
        מראה
      </h2>
      <div className="card">
        <div className="tabs theme-choices" role="radiogroup" aria-labelledby="theme-title">
          {THEMES.map(({ value, label }) => (
            <label key={value} className={choice === value ? 'on' : undefined}>
              <input
                type="radio"
                className="sr-only"
                name="theme"
                value={value}
                checked={choice === value}
                onChange={() => choose(value)}
              />
              <span className={`theme-swatch is-${value}`} aria-hidden="true" />
              {label}
            </label>
          ))}
        </div>
        <p className="muted hint">כהה נוח בערב ובחושך. &quot;כמו במכשיר&quot; מתחלף לבד, לפי הטלפון או המחשב.</p>
      </div>
    </section>
  );
}
