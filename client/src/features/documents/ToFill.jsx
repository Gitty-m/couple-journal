/** Something only the owner can say. It's marked and not guessed; before publishing, none of these may be left. */
export default function ToFill({ children }) {
  return <mark className="to-fill">להשלמה: {children}</mark>;
}
