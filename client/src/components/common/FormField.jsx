import { useId } from 'react';

/** A labelled input. Renders a <textarea> when `as="textarea"`. */
export default function FormField({ label, as = 'input', ...inputProps }) {
  const id = useId();
  const Input = as;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Input id={id} {...inputProps} />
    </div>
  );
}
