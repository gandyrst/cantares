import { useMemo, useState } from 'react'
import type { Video } from '../types'
import { typeLabel } from '../utils/videoType'

interface LibraryProps {
  library: Video[]
  loading: boolean
  error: string | null
  currentId: string | null
  onPlay: (video: Video) => void
  onEnqueue: (video: Video) => void
  onRemove: (video: Video) => void
  onOpenAdd: () => void
}

export function Library({ library, loading, error, currentId, onPlay, onEnqueue, onRemove, onOpenAdd }: LibraryProps) {
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return library
    return library.filter(
      (v) => v.title.toLowerCase().includes(q) || v.url.toLowerCase().includes(q) || v.type.includes(q),
    )
  }, [library, query])

  return (
    <section className="library">
      <div className="panel-header">
        <h2>Biblioteca</h2>
        <div className="library-tools">
          <input
            type="search"
            className="search-input"
            placeholder="Buscar por título, URL o tipo…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button className="primary-btn" onClick={onOpenAdd}>
            + Añadir
          </button>
        </div>
      </div>

      {error && <p className="error-text">{error}</p>}

      {loading ? (
        <p className="empty-hint">Cargando biblioteca…</p>
      ) : filtered.length === 0 ? (
        <p className="empty-hint">
          {library.length === 0
            ? 'No hay videos todavía. Añade una URL o sube un archivo.'
            : 'No se encontraron resultados.'}
        </p>
      ) : (
        <ul className="library-grid">
          {filtered.map((video) => {
            const isCurrent = video.id === currentId
            return (
              <li key={video.id} className={`library-card ${isCurrent ? 'active' : ''}`}>
                <div className="library-card-body" onClick={() => onPlay(video)}>
                  <div className="library-card-thumb">
                    <span className="play-icon">▶</span>
                  </div>
                  <div className="library-card-info">
                    <h3>{video.title}</h3>
                    <span className={`badge badge-${video.type}`}>{typeLabel(video.type)}</span>
                    <p className="library-card-url">{video.url}</p>
                  </div>
                </div>
                <div className="library-card-actions">
                  <button className="mini-btn" onClick={() => onPlay(video)} title="Reproducir ahora">
                    Reproducir
                  </button>
                  <button className="mini-btn" onClick={() => onEnqueue(video)} title="Añadir a la cola">
                    + Cola
                  </button>
                  <button className="mini-btn danger" onClick={() => onRemove(video)} title="Eliminar">
                    ✕
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
