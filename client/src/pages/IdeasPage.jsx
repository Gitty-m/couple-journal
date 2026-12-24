import { useState } from 'react';
import { ideasApi } from '../api/ideas.api.js';
import { IDEA_CATEGORIES } from '../constants/ideas.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSpace } from '../context/SpaceContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useAppLayout } from '../hooks/useAppLayout.js';
import { useAsyncData } from '../hooks/useAsyncData.js';
import { copyText } from '../utils/copyText.js';
import PageHeader from '../components/common/PageHeader.jsx';
import LoadStatus from '../components/common/LoadStatus.jsx';
import Icon from '../components/common/Icon.jsx';
import Tabs from '../components/common/Tabs.jsx';
import IdeaRow from '../features/ideas/IdeaRow.jsx';

const TABS = Object.entries(IDEA_CATEGORIES).map(([value, { title, icon }]) => ({ value, label: title, icon }));

export default function IdeasPage() {
  const { openDialog, refreshData, dataVersion } = useAppLayout();
  const showToast = useToast();
  const { user } = useAuth();
  const { currentSpace, coupleSpace, isPrivate, isSharedItem, itemLabel } = useSpace();
  const [tab, setTab] = useState('dates');
  const [picked, setPicked] = useState(null);

  const suggested = useAsyncData(() => ideasApi.getSuggestions(), []);
  const loaded = useAsyncData(() => ideasApi.list(currentSpace.id, tab), [currentSpace.id, tab], {
    version: dataVersion,
  });

  const category = IDEA_CATEGORIES[tab];
  const builtIn = suggested.data?.[tab] ?? [];
  const own = loaded.data ?? [];

  const shuffle = () => {
    const pool = [...builtIn, ...own.map((i) => i.text)];
    if (pool.length) setPicked(pool[Math.floor(Math.random() * pool.length)]);
  };

  const copy = async (text) => {
    showToast((await copyText(text)) ? 'הברכה הועתקה' : 'הדפדפן לא הרשה להעתיק');
  };

  const remove = async (idea) => {
    await ideasApi.remove(idea.spaceId, idea.id);
    refreshData();
  };

  // Personal ideas can be shared with the partner once the couple is paired.
  const share = isPrivate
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
          <Tabs options={TABS} value={tab} onChange={selectTab} />

          <div className="card idea-pick">
            <span className="idea-pick-icon">
              <Icon name={category.icon} size={24} />
            </span>
            <h2 aria-live="polite">{picked ?? 'צריכים השראה?'}</h2>
            <button type="button" className="btn" onClick={shuffle}>
              <Icon name="shuffle" size={17} />
              הגרילו לי רעיון
            </button>
          </div>
        </div>

        <div>
          <LoadStatus of={loaded} title="הרעיונות שהוספתם לא נטענו" shape={null} compact />
          {own.length > 0 && (
            <>
              <h2 className="section-title">{isPrivate ? 'שלי' : 'שלנו'}</h2>
              <div className="list grouped">
                {own.map((idea) => (
                  <IdeaRow
                    key={idea.id}
                    text={idea.text}
                    label={itemLabel(idea)}
                    onCopy={onCopy && (() => onCopy(idea.text))}
                    onShare={share && !isSharedItem(idea) ? () => share(idea) : null}
                    // A shared idea is gone at once, so only its writer deletes it
                    onDelete={!idea.createdBy || idea.createdBy === user.id ? () => remove(idea) : null}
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
          <LoadStatus of={suggested} title="ההצעות לא נטענו" />
          <div className="list grouped">
            {builtIn.map((text) => (
              <IdeaRow key={text} text={text} onCopy={onCopy && (() => onCopy(text))} />
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
