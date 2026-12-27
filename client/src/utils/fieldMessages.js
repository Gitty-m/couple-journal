/**
 * What the browser says beside a field that can't be sent yet, in our words: its own are in the language of the browser, and
 * don't name the field, which may be above what is seen. For every form, from one place.
 */

const nameOf = (field) => (field.labels?.[0]?.textContent || field.getAttribute('aria-label') || '').trim();

/** What to say, or nothing: then the browser says it. */
export function messageFor({ valueMissing, typeMismatch, tooShort }, { type, name, minLength }) {
  const label = name.replace(/[?:]$/, '');
  if (valueMissing && (type === 'checkbox' || type === 'radio')) return 'צריך לסמן כאן כדי להמשיך';
  if (valueMissing) return label ? `חסר כאן: ${label}` : 'צריך למלא כאן';
  if (typeMismatch && type === 'email') return 'זו לא כתובת אימייל שלמה';
  if (tooShort) return `צריך לפחות ${minLength} תווים`;
  return '';
}

const said = new Set();
function forget(field) {
  if (!said.delete(field)) return;
  field.setCustomValidity('');
}

export function speakOurWords() {
  document.addEventListener(
    'invalid',
    ({ target: field }) => {
      if (field.validity.customError) return;
      const { type, minLength } = field;
      const message = messageFor(field.validity, { type, minLength, name: nameOf(field) });
      if (!message) return;
      field.setCustomValidity(message);
      said.add(field);
    },
    true,
  );
  for (const change of ['input', 'change']) document.addEventListener(change, ({ target }) => forget(target), true);
  // Sent again: each field is asked anew, also one that was filled in by a button (Enter presses the form's button too)
  document.addEventListener('click', ({ target }) => target.closest?.('button') && [...said].forEach(forget), true);
}
