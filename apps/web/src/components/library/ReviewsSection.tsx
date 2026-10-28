import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { errorMessage } from '../../api/client'
import { marketplaceApi } from '../../api/endpoints'
import type { Review } from '../../api/types'
import { useUser } from '../../auth'
import { useToast } from '../../toast'
import { IconStar } from '../Icons'

export function Stars({ value, onChange }: { value: number; onChange?: (n: number) => void }) {
  return (
    <div className="lib-stars" role={onChange ? 'radiogroup' : 'img'} aria-label={`${value} de 5 estrelas`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          className={`lib-star ${n <= value ? 'filled' : ''} ${onChange ? 'interactive' : ''}`}
          onClick={onChange ? () => onChange(n) : undefined}
          tabIndex={onChange ? 0 : -1}
          role={onChange ? 'radio' : undefined}
          aria-checked={onChange ? n === value : undefined}
          aria-label={onChange ? `${n} estrela${n > 1 ? 's' : ''}` : undefined}
        >
          <IconStar />
        </button>
      ))}
    </div>
  )
}

/** RF-B07 / RN-12: uma avaliação por usuário; o autor edita ou apaga a sua. */
export function ReviewsSection({ libraryId, avg, count }: { libraryId: string; avg: number; count: number }) {
  const user = useUser()
  const toast = useToast()
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [editing, setEditing] = useState<{ id: string; rating: number; comment: string } | null>(null)

  const reviews = useQuery({
    queryKey: ['library', libraryId, 'reviews', page],
    queryFn: () => marketplaceApi.reviews(libraryId, page),
  })
  // Invalida a biblioteca inteira: média e contagem do cabeçalho mudam junto.
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['library', libraryId] })
  const onError = (err: unknown) => toast.error('Erro', errorMessage(err))

  const create = useMutation({
    mutationFn: () => marketplaceApi.review({ contentId: libraryId, rating, comment: comment.trim() || null }),
    onSuccess: () => {
      setRating(0)
      setComment('')
      setPage(1)
      toast.success('Avaliação enviada!', 'Obrigado pelo seu feedback.')
      return refresh()
    },
    onError,
  })
  const update = useMutation({
    mutationFn: (e: NonNullable<typeof editing>) =>
      marketplaceApi.updateReview(e.id, { rating: e.rating, comment: e.comment.trim() || null }),
    onSuccess: () => {
      setEditing(null)
      return refresh()
    },
    onError,
  })
  const remove = useMutation({ mutationFn: marketplaceApi.removeReview, onSuccess: refresh, onError })

  const list = reviews.data?.data ?? []
  // ponytail: só enxerga a própria avaliação na página carregada; fora dela o POST responde 422 (RN-12).
  const alreadyReviewed = list.some((r) => r.userId === user.id)
  const totalPages = reviews.data ? Math.ceil(reviews.data.total / reviews.data.perPage) : 0

  return (
    <section className="lib-reviews" aria-labelledby="lib-reviews-title">
      <div className="lib-reviews-head">
        <h2 className="lib-reviews-title" id="lib-reviews-title">
          Avaliações
        </h2>
        {count > 0 && (
          <div className="lib-reviews-summary">
            <span className="lib-reviews-avg">{avg.toFixed(1)}</span>
            <Stars value={Math.round(avg)} />
            <span>{count === 1 ? '1 avaliação' : `${count} avaliações`}</span>
          </div>
        )}
      </div>

      {!alreadyReviewed && (
        <form
          className="lib-review-form"
          onSubmit={(e) => {
            e.preventDefault()
            if (rating) create.mutate()
          }}
        >
          <div className="lib-review-form-head">
            <span className="lib-review-form-label">Sua avaliação</span>
            <Stars value={rating} onChange={setRating} />
          </div>
          <textarea
            className="form-input lib-review-textarea"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="O que achou deste acervo? (opcional)"
            rows={3}
            aria-label="Comentário"
          />
          <div className="lib-review-form-foot">
            <button className="btn btn-secondary btn-sm" type="submit" disabled={create.isPending || !rating}>
              {create.isPending ? 'Enviando...' : rating ? 'Enviar avaliação' : 'Escolha uma nota'}
            </button>
          </div>
        </form>
      )}

      {reviews.isLoading ? (
        <p className="lib-review-empty">Carregando avaliações...</p>
      ) : reviews.isError ? (
        <p className="lib-review-empty">{errorMessage(reviews.error)}</p>
      ) : !list.length ? (
        <p className="lib-review-empty">Nenhuma avaliação ainda. A sua pode ser a primeira.</p>
      ) : (
        <div className="lib-review-list">
          {list.map((r) => (
            <ReviewItem
              key={r.id}
              review={r}
              mine={r.userId === user.id}
              editing={editing?.id === r.id ? editing : null}
              onEdit={() => setEditing({ id: r.id, rating: r.rating, comment: r.comment ?? '' })}
              onChangeEdit={setEditing}
              onCancel={() => setEditing(null)}
              onSave={() => editing && update.mutate(editing)}
              onDelete={() => remove.mutate(r.id)}
              busy={update.isPending || remove.isPending}
            />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <nav className="lib-pagination" aria-label="Paginação das avaliações">
          <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Anterior
          </button>
          <span className="lib-pagination-info">
            Página {page} de {totalPages}
          </span>
          <button className="btn btn-ghost btn-sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
            Próxima
          </button>
        </nav>
      )}
    </section>
  )
}

type Editing = { id: string; rating: number; comment: string }

function ReviewItem({
  review: r,
  mine,
  editing,
  onEdit,
  onChangeEdit,
  onCancel,
  onSave,
  onDelete,
  busy,
}: {
  review: Review
  mine: boolean
  editing: Editing | null
  onEdit: () => void
  onChangeEdit: (e: Editing) => void
  onCancel: () => void
  onSave: () => void
  onDelete: () => void
  busy: boolean
}) {
  return (
    <article className="lib-review-item">
      <div className="lib-review-author">
        <div className="lib-review-avatar">
          {r.avatarUrl ? <img src={r.avatarUrl} alt="" /> : (r.username ?? '?')[0]?.toUpperCase()}
        </div>
        <div className="lib-review-author-info">
          <span className="lib-review-username">{r.username ?? 'Anônimo'}</span>
          <span className="lib-review-date">{new Date(r.createdAt).toLocaleDateString('pt-BR')}</span>
        </div>
        <div className="lib-review-right">
          {!editing && <Stars value={r.rating} />}
          {mine && !editing && (
            <>
              <button type="button" className="btn btn-ghost btn-sm" onClick={onEdit}>
                Editar
              </button>
              <button type="button" className="btn btn-danger btn-sm" onClick={onDelete} disabled={busy}>
                Apagar
              </button>
            </>
          )}
        </div>
      </div>

      {editing ? (
        <div className="lib-review-edit">
          <Stars value={editing.rating} onChange={(rating) => onChangeEdit({ ...editing, rating })} />
          <textarea
            className="form-input lib-review-textarea"
            value={editing.comment}
            onChange={(e) => onChangeEdit({ ...editing, comment: e.target.value })}
            rows={3}
            aria-label="Comentário"
          />
          <div className="lib-review-edit-actions">
            <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>
              Cancelar
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onSave} disabled={busy}>
              Salvar
            </button>
          </div>
        </div>
      ) : (
        r.comment && <p className="lib-review-comment">{r.comment}</p>
      )}
    </article>
  )
}
