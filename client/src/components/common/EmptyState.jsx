export default function EmptyState({ emoji, children, card = false }) {
  return (
    <div className={card ? 'card empty' : 'empty'}>
      {emoji && <span className="em">{emoji}</span>}
      {children}
    </div>
  );
}
