import { useId, useRef } from 'react';

/**
 * A labelled input. Renders a <textarea> when `as="textarea"`. `onClear`: a small button that empties it, while there is
 * something in it (a date or an hour that may stay empty: not every browser offers a way to empty one).
 */
export default function FormField({ label, as = 'input', onClear, ...inputProps }) {
  const id = useId();
  const field = useRef(null);
  const Input = as;
  const clear = () => {
    field.current.focus(); // The button goes away with what it emptied
    onClear();
  };
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {onClear && inputProps.value && (
        <button type="button" className="link-btn field-clear" onClick={clear}>
          ניקוי<span className="sr-only"> של {label}</span>
        </button>
      )}
      <Input ref={field} id={id} {...inputProps} />
    </div>
  );
}
