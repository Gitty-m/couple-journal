export default function ErrorMessage({ error }) {
  return (
    <p className="err" role="alert">
      {error ? error.message || String(error) : ''}
    </p>
  );
}
