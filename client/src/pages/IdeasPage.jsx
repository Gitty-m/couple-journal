import { useState } from 'react';
import { ideasApi } from '../api/ideas.api.js';
import { IDEA_CATEGORIES } from '../constants/ideas.js';
import { useSpace } from '../context/SpaceContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAppLayout } from '../hooks/useAppLayout.js';
import { useAsyncData } from '../hooks/useAsyncData.js';
import PageHeader from '../components/common/PageHeader.jsx';
import Icon from '../components/common/Icon.jsx';

function IdeaRow({ icon, text, label, onCopy, onShare, onDelete }) {
  return (
    <div className="row">
      <span className="badge">
        <Icon name={icon} size={20} />
      </span>
      <span className="body">
        <span className="title light">{text}</span>
        {label && <span className="sub">{label}</span>}
      </span>
      {onCopy && (
        <button type="button" className="icon-btn" onClick={onCopy} aria-label="העתקה">
          <Icon name="copy" size={18} />
        </button>
      )}
      {onShare && (
        <button type="button" className="icon-btn" onClick={onShare} aria-label="שיתוף ביומן הזוגי">
          <Icon name="users" size={18} />
        </button>
      )}
      {onDelete && (
        <button type="button" className="icon-btn" onClick={onDelete} aria-label="מחיקה">
          <Icon name="trash" size={18} />
        </button>
      )}
    </div>
  );
}

export default function IdeasPage() {
  const { openDialog, refreshData, dataVersion } = useAppLayout();
  const showToast = useToast();
  const { currentSpace, coupleSpace, isPrivate, isSharedItem, itemLabel } = useSpace();
  const [tab, setTab] = useState('dates');
  const [picked, setPicked] = useState(null);

  const { data: suggestions } = useAsyncData(() => ideasApi.getSuggestions(), []);
  const { data: mine } = useAsyncData(() => ideasApi.list(currentSpace.id, tab), [currentSpace.id, tab], {
    version: dataVersion,
  });

  const category = IDEA_CATEGORIES[tab];
  const builtIn = suggestions?.[tab] ?? [];
  const own = mine ?? [];

  const shuffle = () => {
    const pool = [...builtIn, ...own.map((i) => i.text)];
    if (pool.length) setPicked(pool[Math.floor(Math.random() * pool.length)]);
  };

  const copy = async (text) => {
    await navigator.clipboard?.writeText(text);
    showToast('הברכה הועתקה');
  };

  const remove = async (idea) => {
    await ideasApi.remove(idea.spaceId, idea.id);
    refreshData();
  };

  // Personal ideas can be shared with the partner once the couple is paired.
  const share =
    isPrivate
      ? async (idea) => {
          await ideasApi.move(idea.spaceId, idea.id, coupleSpace.id);
          refreshData();
          showToast('שותף ביומן הזוגי');
        }
      : null;

  const selectTab = (key) => {
    setTab(key);
    setPicked(null);
  };

  const onCopy = tab === 'wishes' ? copy : null;

  return (
    <>
      <PageHeader title="רעיונות" backTo="/more" />

      {/* On desktop the categories and the "inspire me" card stay beside the lists. */}
      <div className="ideas-layout">
        <div className="ideas-aside">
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
                <Icon name={c.icon} size={16} />
                {c.title}
              </button>
            ))}
          </div>

          <div className="card idea-pick">
            <span className="idea-pick-icon">
              <Icon name={category.icon} size={24} />
            </span>
            <h3 aria-live="polite">{picked ?? 'צריכים השראה?'}</h3>
            <button type="button" className="btn" onClick={shuffle}>
              <Icon name="shuffle" size={17} />
              הגרילו לי רעיון
            </button>
          </div>
        </div>

        <div>
          {own.length > 0 && (
            <>
              <h2 className="section-title">{isPrivate ? 'שלי' : 'שלנו'}</h2>
              <div className="list grouped">
                {own.map((idea) => (
                  <IdeaRow
                    key={idea.id}
                    icon={category.icon}
                    text={idea.text}
                    label={itemLabel(idea)}
                    onCopy={onCopy && (() => onCopy(idea.text))}
                    onShare={share && !isSharedItem(idea) ? () => share(idea) : null}
                    onDelete={() => remove(idea)}
                  />
                ))}
              </div>
            </>
          )}

          <div className="section-title">
            <h2>{category.title} מומלצים</h2>
            <button type="button" className="link-btn" onClick={() => openDialog('idea', { category: tab })}>
              {isPrivate ? '+ רעיון משלי' : '+ רעיון משלנו'}
            </button>
          </div>
          <div className="list grouped">
            {builtIn.map((text) => (
              <IdeaRow key={text} icon={category.icon} text={text} onCopy={onCopy && (() => onCopy(text))} />
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
