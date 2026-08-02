import type { Video } from '../types'
import { typeLabel } from '../utils/videoType'

interface PlaylistProps {
  queue: Video[]
  currentId: string | null
  onPlay: (video: Video) => void
  onRemove: (id: string) => void
  onMove: (from: number, to: number) => void
  onClear: () => void
}

export function Playlist({ queue, currentId, onPlay, onRemove, onMove, onClear }: PlaylistProps) {
  return (
    <aside className="playlist">
      <div className="panel-header">
        <h2>Cola de reproducción</h2>
        {queue.length > 0 && (
          <button className="ghost-btn" onClick={onClear} title="Vaciar cola">
            Vaciar
          </button>
        )}
      </div>

      {queue.length === 0 ? (
        <p className="empty-hint">
          La cola está vacía. Haz clic en «Reproducir» o «+ Cola» en un video de la biblioteca.
        </p>
      ) : (
        <ul className="playlist-list">
          {queue.map((video, index) => {
            const isCurrent = video.id === currentId
            return (
              <li key={video.id} className={`playlist-item ${isCurrent ? 'active' : ''}`}>
                <span className="playlist-index">{index + 1}</span>
                <button className="playlist-main" onClick={() => onPlay(video)} title="Reproducir">
                  <span className="playlist-title">{video.title}</span>
                  <span className="playlist-meta">{typeLabel(video.type)}</span>
                </button>
                <span className="playlist-actions">
                  <button
                    className="mini-btn"
                    onClick={() => onMove(index, index - 1)}
                    disabled={index === 0}
                    title="Subir"
                  >
                    ▲
                  </button>
                  <button
                    className="mini-btn"
                    onClick={() => onMove(index, index + 1)}
                    disabled={index === queue.length - 1}
                    title="Bajar"
                  >
                    ▼
                  </button>
                  <button className="mini-btn danger" onClick={() => onRemove(video.id)} title="Quitar">
                    ✕
                  </button>
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </aside>
  )
}
