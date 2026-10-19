import { useState } from 'react';
import { ideasApi } from '../api/ideas.api.js';
import { IDEA_CATEGORIES } from '../constants/ideas.js';
import { useToast } from '../context/ToastContext.jsx';
import { useAppLayout } from '../hooks/useAppLayout.js';
import { useAsyncData } from '../hooks/useAsyncData.js';
import PageHeader from '../components/common/PageHeader.jsx';

function IdeaRow({ emoji, text, onCopy, onDelete }) {
  return (
    <div className="row">
      <span className="badge">{emoji}</span>
      <span className="body">
        <span className="title light">{text}</span>
      </span>
      {onCopy && (
        <button type="button" className="icon-btn" onClick={onCopy} aria-label="העתקה">
          📋
        </button>
      )}
      {onDelete && (
        <button type="button" className="icon-btn" onClick={onDelete} aria-label="מחיקה">
          🗑
        </button>
      )}
    </div>
  );
}

export default function IdeasPage() {
  const { openDialog, refreshData, dataVersion } = useAppLayout();
  const showToast = useToast();
  const [tab, setTab] = useState('dates');
  const [picked, setPicked] = useState(null);

  const { data: suggestions } = useAsyncData(() => ideasApi.getSuggestions(), []);
  const { data: mine } = useAsyncData(() => ideasApi.list(tab), [tab, dataVersion]);

  const category = IDEA_CATEGORIES[tab];
  const builtIn = suggestions?.[tab] ?? [];
  const own = mine ?? [];

  const shuffle = () => {
    const pool = [...builtIn, ...own.map((i) => i.text)];
    if (pool.length) setPicked(pool[Math.floor(Math.random() * pool.length)]);
  };

  const copy = async (text) => {
    await navigator.clipboard?.writeText(text);
    showToast('הברכה הועתקה 💌');
  };

  const remove = async (id) => {
    await ideasApi.remove(id);
    refreshData();
  };

  const selectTab = (key) => {
    setTab(key);
    setPicked(null);
  };

  const onCopy = tab === 'wishes' ? copy : null;

  return (
    <>
      <PageHeader title="רעיונות" backTo="/more" />

      <div className="tabs" role="tablist">
        {Object.entries(IDEA_CATEGORIES).map(([key, c]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={key === tab}
            className={key === tab ? 'on' : undefined}
            onClick={() => selectTab(key)}
          >
            {c.emoji} {c.title}
          </button>
        ))}
      </div>

      <div className="card idea-pick">
        <div className="em" aria-hidden="true">{category.emoji}</div>
        <h3 aria-live="polite">{picked ?? 'צריכים השראה?'}</h3>
        <button type="button" className="btn" onClick={shuffle}>
          🎲 הגרילו לי רעיון
        </button>
      </div>

      {own.length > 0 && (
        <>
          <h2 className="section-title">שלנו</h2>
          <div className="list">
            {own.map((idea) => (
              <IdeaRow
                key={idea.id}
                emoji={category.emoji}
                text={idea.text}
                onCopy={onCopy && (() => onCopy(idea.text))}
                onDelete={() => remove(idea.id)}
              />
            ))}
          </div>
        </>
      )}

      <div className="section-title">
        <h2>{category.title} מומלצים</h2>
        <button type="button" className="link-btn" onClick={() => openDialog('idea', { category: tab })}>
          + רעיון משלנו
        </button>
      </div>
      <div className="list">
        {builtIn.map((text) => (
          <IdeaRow key={text} emoji={category.emoji} text={text} onCopy={onCopy && (() => onCopy(text))} />
        ))}
      </div>
    </>
  );
}
