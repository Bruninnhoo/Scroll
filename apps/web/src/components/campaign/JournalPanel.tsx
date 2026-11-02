import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { errorMessage } from '../../api/client'
import { charactersApi } from '../../api/endpoints'
import type { JournalNote } from '../../api/types'
import { useToast } from '../../toast'
import { ConfirmModal } from '../ConfirmModal'
import { IconPin, IconTrash } from '../Icons'

const formatTime = (d: Date) => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

function formatDate(iso: string) {
  const d = new Date(iso)
  return d.toDateString() === new Date().toDateString() ? formatTime(d) : d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
}

/** RF-I04: fixadas primeiro, depois a mais recente. A API já devolve assim; reaplicado após cada escrita. */
const sortNotes = (notes: JournalNote[]) =>
  [...notes].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt))

const DROPDOWN_HEIGHT = 84
const DROPDOWN_WIDTH = 148
const AUTOSAVE_MS = 800

type Pending = { noteId: string; title: string; content: string }

/** Diário do personagem. RN-09: só o dono escreve (`canWrite`); o Mestre lê. */
export function JournalPanel({ campaignId, characterId, canWrite }: { campaignId: string; characterId: string; canWrite: boolean }) {
  const toast = useToast()
  const queryClient = useQueryClient()
  const key = ['campaign', campaignId, 'character', characterId, 'journal']
  const notesQuery = useQuery({ queryKey: key, queryFn: () => charactersApi.journal(campaignId, characterId) })

  const [activeId, setActiveId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [menu, setMenu] = useState<{ noteId: string; top: number; left: number } | null>(null)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [draftTitle, setDraftTitle] = useState('')
  const [draftContent, setDraftContent] = useState('')
  const [saveStatus, setSaveStatus] = useState<string | null>(null) // 'saving' | horário do último save

  const timer = useRef<ReturnType<typeof setTimeout>>()
  const pending = useRef<Pending | null>(null)

  const replaceNote = (note: JournalNote) =>
    queryClient.setQueryData<JournalNote[]>(key, (prev) => sortNotes((prev ?? []).map((n) => (n.id === note.id ? note : n))))

  const update = async (noteId: string, body: { title?: string; content?: string; pinned?: boolean }) => {
    try {
      replaceNote(await charactersApi.updateNote(campaignId, characterId, noteId, body))
      return true
    } catch (err) {
      toast.error('Erro', errorMessage(err))
      return false
    }
  }

  // Salva o rascunho pendente já (troca de nota, desmontagem) para não perder a última edição.
  const flush = useRef(async () => {})
  flush.current = async () => {
    clearTimeout(timer.current)
    const p = pending.current
    if (!p) return
    pending.current = null
    // O título é obrigatório (RF-I04): vazio mantém o anterior.
    const ok = await update(p.noteId, { content: p.content, ...(p.title.trim() ? { title: p.title } : {}) })
    setSaveStatus(ok ? formatTime(new Date()) : null)
  }
  useEffect(() => () => void flush.current(), [])

  useEffect(() => {
    if (!menu) return
    const close = () => setMenu(null)
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [menu])

  const notes = notesQuery.data ?? []
  const activeNote = notes.find((n) => n.id === activeId) ?? null
  const filtered = search.trim() ? notes.filter((n) => n.title.toLowerCase().includes(search.trim().toLowerCase())) : notes

  const select = (note: JournalNote | null) => {
    void flush.current()
    setActiveId(note?.id ?? null)
    setDraftTitle(note?.title ?? '')
    setDraftContent(note?.content ?? '')
    setSaveStatus(null)
    setMenu(null)
  }

  const edit = (title: string, content: string) => {
    setDraftTitle(title)
    setDraftContent(content)
    if (!canWrite || !activeId) return
    pending.current = { noteId: activeId, title, content }
    setSaveStatus('saving')
    clearTimeout(timer.current)
    timer.current = setTimeout(() => void flush.current(), AUTOSAVE_MS)
  }

  const createNote = async () => {
    try {
      const note = await charactersApi.createNote(campaignId, characterId, { title: 'Nova nota', content: '' })
      queryClient.setQueryData<JournalNote[]>(key, (prev) => sortNotes([note, ...(prev ?? [])]))
      setSearch('')
      select(note)
    } catch (err) {
      toast.error('Erro', errorMessage(err))
    }
  }

  const togglePin = (note: JournalNote) => void update(note.id, { pinned: !note.pinned })

  const confirmDelete = async () => {
    const noteId = deleteId
    setDeleteId(null)
    if (!noteId) return
    if (pending.current?.noteId === noteId) {
      clearTimeout(timer.current)
      pending.current = null
    }
    try {
      await charactersApi.removeNote(campaignId, characterId, noteId)
      queryClient.setQueryData<JournalNote[]>(key, (prev) => prev?.filter((n) => n.id !== noteId))
      if (activeId === noteId) select(null)
    } catch (err) {
      toast.error('Erro', errorMessage(err))
    }
  }

  const openMenu = (e: React.MouseEvent<HTMLButtonElement>, noteId: string) => {
    e.stopPropagation()
    if (menu?.noteId === noteId) return setMenu(null)
    const rect = e.currentTarget.getBoundingClientRect()
    const top = window.innerHeight - rect.bottom < DROPDOWN_HEIGHT + 8 ? rect.top - DROPDOWN_HEIGHT - 2 : rect.bottom + 2
    setMenu({ noteId, top, left: rect.right - DROPDOWN_WIDTH })
  }

  if (notesQuery.isPending) {
    return (
      <div className="chars-loading" style={{ padding: '2rem 0' }}>
        Carregando diário...
      </div>
    )
  }
  if (notesQuery.isError) return <div className="cc-empty">{errorMessage(notesQuery.error)}</div>

  const menuNote = menu && notes.find((n) => n.id === menu.noteId)

  return (
    <div className="journal-panel">
      <div className="journal-sidebar">
        {canWrite && (
          <button className="journal-new-btn btn btn-primary btn-sm" onClick={createNote}>
            + Nova Nota
          </button>
        )}
        <input className="journal-search-input" placeholder="Pesquisar notas..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <div className="journal-note-list">
          {filtered.length === 0 ? (
            <p className="journal-empty-sidebar">
              {search ? 'Nenhuma nota encontrada.' : `Nenhuma nota ainda.${canWrite ? ' Crie sua primeira nota.' : ''}`}
            </p>
          ) : (
            filtered.map((note) => (
              <div key={note.id} className="journal-note-row">
                <button className={`journal-note-item${activeId === note.id ? ' journal-note-item--active' : ''}`} onClick={() => select(note)}>
                  <div className="journal-note-item-header">
                    {note.pinned && (
                      <span className="journal-pin-indicator" title="Fixada">
                        <IconPin size={14} />
                      </span>
                    )}
                    <span className="journal-note-item-title">{note.title || <em className="journal-untitled">Sem título</em>}</span>
                  </div>
                  <span className="journal-note-item-date">{formatDate(note.updatedAt)}</span>
                </button>
                {canWrite && (
                  <div className="journal-note-menu-wrap">
                    <button className="journal-note-menu-btn" title="Opções" onClick={(e) => openMenu(e, note.id)}>
                      ⋮
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      <div className="journal-editor">
        {!activeNote ? (
          <div className="journal-empty-editor">
            <p>{notes.length === 0 ? 'Nenhuma nota ainda.' : 'Selecione uma nota para lê-la ou editá-la.'}</p>
          </div>
        ) : (
          <>
            <div className="journal-editor-header">
              <input
                className="journal-title-input"
                placeholder="Título da nota..."
                value={draftTitle}
                onChange={(e) => edit(e.target.value, draftContent)}
                readOnly={!canWrite}
                maxLength={200}
              />
              {canWrite && (
                <div className="journal-editor-actions">
                  <button
                    className={`journal-action-btn${activeNote.pinned ? ' journal-action-btn--active' : ''}`}
                    title={activeNote.pinned ? 'Desafixar nota' : 'Fixar nota'}
                    onClick={() => togglePin(activeNote)}
                  >
                    <IconPin size={16} />
                  </button>
                  <button className="journal-action-btn journal-action-btn--danger" title="Excluir nota" onClick={() => setDeleteId(activeNote.id)}>
                    <IconTrash size={16} />
                  </button>
                </div>
              )}
            </div>
            <div className="journal-editor-divider" />
            <textarea
              className="journal-content-input"
              placeholder={canWrite ? 'Escreva sua nota aqui...' : ''}
              value={draftContent}
              onChange={(e) => edit(draftTitle, e.target.value)}
              readOnly={!canWrite}
            />
            <div className="journal-footer">
              {!canWrite ? (
                <span className="journal-save-status journal-save-status--idle">Somente leitura</span>
              ) : saveStatus === 'saving' ? (
                <span className="journal-save-status journal-save-status--saving">Salvando...</span>
              ) : saveStatus ? (
                <span className="journal-save-status">Salvo automaticamente · {saveStatus}</span>
              ) : (
                <span className="journal-save-status journal-save-status--idle">Edições salvas automaticamente</span>
              )}
            </div>
          </>
        )}
      </div>

      {deleteId && (
        <ConfirmModal
          title="Excluir Nota"
          message="Tem certeza que deseja excluir esta nota? Esta ação não pode ser desfeita."
          confirmLabel="Excluir"
          danger
          onConfirm={confirmDelete}
          onCancel={() => setDeleteId(null)}
        />
      )}

      {/* Portal: a sidebar tem overflow e cortaria o menu. */}
      {menu &&
        menuNote &&
        createPortal(
          <div className="journal-note-dropdown" style={{ top: menu.top, left: menu.left }} onClick={(e) => e.stopPropagation()}>
            <button
              className="journal-dropdown-item"
              onClick={() => {
                togglePin(menuNote)
                setMenu(null)
              }}
            >
              <IconPin size={16} /> {menuNote.pinned ? 'Desafixar' : 'Fixar'}
            </button>
            <button
              className="journal-dropdown-item journal-dropdown-item--danger"
              onClick={() => {
                setDeleteId(menuNote.id)
                setMenu(null)
              }}
            >
              <IconTrash size={16} /> Excluir
            </button>
          </div>,
          document.body,
        )}
    </div>
  )
}
