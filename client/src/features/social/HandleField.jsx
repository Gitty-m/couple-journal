import { useEffect, useId, useState } from 'react';
import { profileApi } from '../../api/profile.api.js';

/** The @handle input, checking with the server (while typing) that it's well-formed and free. */
export default function HandleField({ spaceId, value, onChange, onAvailability }) {
  const id = useId();
  const [status, setStatus] = useState(null); // { valid, available } of the current value

  useEffect(() => {
    setStatus(null);
    onAvailability?.(false);
    if (!value) return undefined;
    let active = true;
    const timer = setTimeout(() => {
      profileApi
        .checkHandle(spaceId, value)
        .then((result) => {
          if (!active) return;
          setStatus(result);
          onAvailability?.(result.valid && result.available);
        })
        .catch(() => {});
    }, 350);
    return () => {
      active = false;
      clearTimeout(timer);
    };
    // onAvailability is a callback from the parent; re-checking only depends on the handle itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spaceId, value]);

  let hint = '3–30 אותיות באנגלית, ספרות, נקודה או קו תחתון';
  if (status && !status.valid) hint = 'רק אותיות באנגלית, ספרות, נקודה וקו תחתון (3–30)';
  else if (status && !status.available) hint = '✗ השם הזה תפוס';
  else if (status) hint = '✓ פנוי';

  return (
    <div className="field">
      <label htmlFor={id}>שם משתמש</label>
      <div className="handle-input" dir="ltr">
        <span aria-hidden="true">@</span>
        <input
          id={id}
          value={value}
          maxLength={30}
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => onChange(e.target.value.toLowerCase().replace(/\s/g, ''))}
        />
      </div>
      <p className={`hint${status && !(status.valid && status.available) ? ' bad' : status ? ' good' : ''}`}>{hint}</p>
    </div>
  );
}
