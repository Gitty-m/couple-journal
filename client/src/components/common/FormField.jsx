import { useId } from 'react';

/**
 * A labelled input. Renders a <textarea> when `as="textarea"`. `onClear`: a small button that empties it, while there is
 * something in it (a date or an hour that may stay empty: not every browser offers a way to empty one).
 */
export default function FormField({ label, as = 'input', onClear, ...inputProps }) {
  const id = useId();
  const Input = as;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {onClear && inputProps.value && (
        <button type="button" className="link-btn field-clear" onClick={onClear}>
          ניקוי<span className="sr-only"> של {label}</span>
        </button>
      )}
      <Input id={id} {...inputProps} />
    </div>
  );
}
