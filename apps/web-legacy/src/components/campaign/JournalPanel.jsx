import { useEffect, useState, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useToast } from '../../contexts/ToastContext';
import { campaignsApi } from '../../api/campaigns';
import { ConfirmModal } from '../ConfirmModal';

function formatTime(dateStr) {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const today = new Date();
  const isToday =
    d.getDate()    === today.getDate()    &&
    d.getMonth()   === today.getMonth()   &&
    d.getFullYear() === today.getFullYear();
  if (isToday) return formatTime(dateStr);
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
}

const sortNotes = (arr) =>
  [...arr].sort((a, b) => {
    if (a.pinned && !b.pinned) return -1;
    if (!a.pinned && b.pinned) return 1;
    return new Date(b.updated_at) - new Date(a.updated_at);
  });

const DROPDOWN_HEIGHT = 84;
const DROPDOWN_WIDTH  = 148;

export function JournalPanel({ campaignId, characterId, isOwner }) {
  const toast = useToast();

  const [notes, setNotes]               = useState([]);
  const [loading, setLoading]           = useState(true);
  const [activeNoteId, setActiveNoteId] = useState(null);
  const [search, setSearch]             = useState('');
  const [menuNoteId, setMenuNoteId]     = useState(null);
  const [menuPos, setMenuPos]           = useState({ top: 0, left: 0 });
  const [deleteNoteId, setDeleteNoteId] = useState(null);

  const [draftTitle, setDraftTitle]     = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [saveStatus, setSaveStatus]     = useState(null);

  const debounceRef  = useRef(null);
  const creatingRef  = useRef(false);
  const btnRefs      = useRef({});

  useEffect(() => {
    if (!menuNoteId) return;
    const close = () => setMenuNoteId(null);
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [menuNoteId]);

  useEffect(() => {
    if (!characterId) return;
    setLoading(true);
    setActiveNoteId(null);
    setNotes([]);
    campaignsApi.getJournal(campaignId, characterId)
      .then(res => setNotes(res.data || []))
      .catch(() => toast.error('Erro', 'Não foi possível carregar o diário.'))
      .finally(() => setLoading(false));
  }, [campaignId, characterId]);

  useEffect(() => {
    if (!activeNoteId) { setDraftTitle(''); setDraftContent(''); setSaveStatus(null); return; }
    const note = notes.find(n => n.note_id === activeNoteId);
    if (!note) return;
    setDraftTitle(note.title ?? '');
    setDraftContent(note.content ?? '');
    setSaveStatus(null);
  }, [activeNoteId]);

  useEffect(() => () => clearTimeout(debounceRef.current), []);

  const activeNote    = notes.find(n => n.note_id === activeNoteId) ?? null;
  const filteredNotes = search.trim()
    ? notes.filter(n => (n.title || '').toLowerCase().includes(search.toLowerCase()))
    : notes;

  const triggerAutoSave = useCallback((title, content) => {
    if (!activeNoteId || creatingRef.current) return;
    clearTimeout(debounceRef.current);
    setSaveStatus('saving');
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await campaignsApi.updateNote(campaignId, characterId, activeNoteId, { title, content });
        setNotes(prev => prev.map(n => n.note_id === activeNoteId ? res.data : n));
        setSaveStatus({ time: formatTime(new Date().toISOString()) });
      } catch {
        toast.error('Erro', 'Não foi possível salvar a nota.');
        setSaveStatus(null);
      }
    }, 800);
  }, [activeNoteId, campaignId, characterId]);

  const handleTitleChange   = (e) => { const v = e.target.value; setDraftTitle(v);   if (isOwner) triggerAutoSave(v, draftContent); };
  const handleContentChange = (e) => { const v = e.target.value; setDraftContent(v); if (isOwner) triggerAutoSave(draftTitle, v); };

  const handleNewNote = async () => {
    creatingRef.current = true;
    try {
      const res = await campaignsApi.createNote(campaignId, characterId, { title: '', content: '' });
      setNotes(prev => [res.data, ...prev]);
      setActiveNoteId(res.data.note_id);
      setSearch('');
    } catch {
      toast.error('Erro', 'Não foi possível criar a nota.');
    } finally {
      creatingRef.current = false;
    }
  };

  const handlePinNote = async (noteId, currentPinned) => {
    try {
      const res = await campaignsApi.updateNote(campaignId, characterId, noteId, { pinned: !currentPinned });
      setNotes(prev => sortNotes(prev.map(n => n.note_id === noteId ? res.data : n)));
    } catch {
      toast.error('Erro', 'Não foi possível atualizar a nota.');
    }
  };

  const handleDeleteNote = (noteId) => setDeleteNoteId(noteId);

  const confirmDelete = async () => {
    const noteId = deleteNoteId;
    setDeleteNoteId(null);
    try {
      await campaignsApi.deleteNote(campaignId, characterId, noteId);
      setNotes(prev => prev.filter(n => n.note_id !== noteId));
      if (activeNoteId === noteId) setActiveNoteId(null);
    } catch {
      toast.error('Erro', 'Não foi possível excluir a nota.');
    }
  };

  const openMenu = (e, noteId) => {
    e.stopPropagation();
    if (menuNoteId === noteId) { setMenuNoteId(null); return; }
    const btn  = btnRefs.current[noteId];
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const top = spaceBelow < DROPDOWN_HEIGHT + 8
      ? rect.top - DROPDOWN_HEIGHT - 2
      : rect.bottom + 2;
    setMenuPos({ top, left: rect.right - DROPDOWN_WIDTH });
    setMenuNoteId(noteId);
  };

  if (loading) return <div className="chars-loading" style={{ padding: '2rem 0' }}>Carregando diário...</div>;

  const menuNote = notes.find(n => n.note_id === menuNoteId);

  return (
    <div className="journal-panel">

      {/* ── Sidebar esquerda ── */}
      <div className="journal-sidebar">
        {isOwner && (
          <button className="journal-new-btn btn btn-primary btn-sm" onClick={handleNewNote}>
            + Nova Nota
          </button>
        )}

        <input
          className="journal-search-input"
          placeholder="Pesquisar notas..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />

        <div className="journal-note-list">
          {filteredNotes.length === 0 ? (
            <p className="journal-empty-sidebar">
              {search ? 'Nenhuma nota encontrada.' : `Nenhuma nota ainda.${isOwner ? ' Crie sua primeira nota.' : ''}`}
            </p>
          ) : (
            filteredNotes.map(note => (
              <div key={note.note_id} className="journal-note-row">
                <button
                  className={`journal-note-item${activeNoteId === note.note_id ? ' journal-note-item--active' : ''}`}
                  onClick={() => { setActiveNoteId(note.note_id); setMenuNoteId(null); }}
                >
                  <div className="journal-note-item-header">
                    {note.pinned && <span className="journal-pin-indicator" title="Fixada">📌</span>}
                    <span className="journal-note-item-title">
                      {note.title || <em className="journal-untitled">Sem título</em>}
                    </span>
                  </div>
                  <span className="journal-note-item-date">{formatDate(note.updated_at)}</span>
                </button>

                {isOwner && (
                  <div className="journal-note-menu-wrap">
                    <button
                      ref={el => { btnRefs.current[note.note_id] = el; }}
                      className="journal-note-menu-btn"
                      title="Opções"
                      onClick={e => openMenu(e, note.note_id)}
                    >
                      ⋮
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* ── Editor direito ── */}
      <div className="journal-editor">
        {!activeNote ? (
          <div className="journal-empty-editor">
            <p>{notes.length === 0 ? 'Nenhuma nota ainda. Crie sua primeira nota.' : 'Selecione uma nota para lê-la ou editá-la.'}</p>
          </div>
        ) : (
          <>
            <div className="journal-editor-header">
              <input
                className="journal-title-input"
                placeholder="Título da nota..."
                value={draftTitle}
                onChange={handleTitleChange}
                readOnly={!isOwner}
                maxLength={200}
              />
              <div className="journal-editor-actions">
                {isOwner && (
                  <button
                    className={`journal-action-btn${activeNote.pinned ? ' journal-action-btn--active' : ''}`}
                    title={activeNote.pinned ? 'Desafixar nota' : 'Fixar nota'}
                    onClick={() => handlePinNote(activeNoteId, activeNote.pinned)}
                  >
                    📌
                  </button>
                )}
                {isOwner && (
                  <button
                    className="journal-action-btn journal-action-btn--danger"
                    title="Excluir nota"
                    onClick={() => handleDeleteNote(activeNoteId)}
                  >
                    🗑
                  </button>
                )}
              </div>
            </div>

            <div className="journal-editor-divider" />

            <textarea
              className="journal-content-input"
              placeholder={isOwner ? 'Escreva sua nota aqui...' : ''}
              value={draftContent}
              onChange={handleContentChange}
              readOnly={!isOwner}
            />

            <div className="journal-footer">
              {saveStatus === 'saving' && <span className="journal-save-status journal-save-status--saving">Salvando...</span>}
              {saveStatus && saveStatus !== 'saving' && <span className="journal-save-status">Salvo automaticamente · {saveStatus.time}</span>}
              {!saveStatus && isOwner && <span className="journal-save-status journal-save-status--idle">Edições salvas automaticamente</span>}
              {!isOwner && <span className="journal-save-status journal-save-status--idle">Somente leitura</span>}
            </div>
          </>
        )}
      </div>

      {/* ── Modal de confirmação de exclusão ── */}
      {deleteNoteId && (
        <ConfirmModal
          title="Excluir Nota"
          message="Tem certeza que deseja excluir esta nota? Esta ação não pode ser desfeita."
          confirmLabel="Excluir"
          cancelLabel="Cancelar"
          danger
          onConfirm={confirmDelete}
          onCancel={() => setDeleteNoteId(null)}
        />
      )}

      {/* ── Dropdown via Portal (fora do DOM da sidebar) ── */}
      {menuNoteId && menuNote && createPortal(
        <div
          className="journal-note-dropdown"
          style={{ top: menuPos.top, left: menuPos.left }}
          onClick={e => e.stopPropagation()}
        >
          <button
            className="journal-dropdown-item"
            onClick={() => { handlePinNote(menuNote.note_id, menuNote.pinned); setMenuNoteId(null); }}
          >
            📌 {menuNote.pinned ? 'Desafixar' : 'Fixar'}
          </button>
          <button
            className="journal-dropdown-item journal-dropdown-item--danger"
            onClick={() => { handleDeleteNote(menuNote.note_id); setMenuNoteId(null); }}
          >
            🗑 Excluir
          </button>
        </div>,
        document.body
      )}
    </div>
  );
}
