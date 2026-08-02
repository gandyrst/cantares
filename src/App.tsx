import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Video } from './types'
import { useVideos } from './hooks/useVideos'
import { usePlaylist } from './hooks/usePlaylist'
import { Player } from './components/Player'
import { Playlist } from './components/Playlist'
import { Library } from './components/Library'
import { AddSourceModal } from './components/AddSourceModal'
import { Login } from './components/Login'
import { useAuth } from './hooks/useAuth'
import { typeLabel } from './utils/videoType'

export default function App() {
  const { user, initializing, logout } = useAuth()
  const { library, loading, error, reload, addFromUrl, addFromFile, remove } = useVideos()
  const playlist = usePlaylist()
  const [current, setCurrent] = useState<Video | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [playerError, setPlayerError] = useState<string | null>(null)

  useEffect(() => {
    if (user) {
      void reload()
    }
  }, [user, reload])

  const currentIndex = useMemo(
    () => (current ? playlist.queue.findIndex((v) => v.id === current.id) : -1),
    [current, playlist.queue],
  )

  const handlePlay = useCallback(
    (video: Video, fromQueue = false) => {
      setCurrent(video)
      setPlayerError(null)
      if (!fromQueue) {
        const idx = library.findIndex((v) => v.id === video.id)
        const rest = idx >= 0 ? library.slice(idx + 1) : []
        playlist.replace(rest)
      }
    },
    [library, playlist],
  )

  const handleEnqueue = useCallback(
    (video: Video) => {
      playlist.enqueue(video)
    },
    [playlist],
  )

  const handleEnded = useCallback(() => {
    setPlayerError(null)
    const q = playlist.queue
    if (q.length === 0) return
    const idx = current ? q.findIndex((v) => v.id === current.id) : -1
    const next = idx >= 0 && idx < q.length - 1 ? q[idx + 1] : null
    if (next) handlePlay(next, true)
  }, [playlist.queue, current, handlePlay])

  const playNext = useCallback(() => {
    const q = playlist.queue
    if (!current || q.length === 0) return
    const next = currentIndex >= 0 && currentIndex < q.length - 1 ? q[currentIndex + 1] : null
    if (next) handlePlay(next, true)
  }, [playlist.queue, current, currentIndex, handlePlay])

  const playPrev = useCallback(() => {
    const q = playlist.queue
    if (!current || q.length === 0) return
    const prev = currentIndex > 0 ? q[currentIndex - 1] : null
    if (prev) handlePlay(prev, true)
  }, [playlist.queue, current, currentIndex, handlePlay])

  const handleRemoveVideo = useCallback(
    async (video: Video) => {
      await remove(video.id)
      playlist.removeAt(video.id)
      if (current?.id === video.id) setCurrent(null)
    },
    [remove, playlist, current],
  )

  const handleAddUrl = useCallback(
    async (title: string, url: string) => {
      const video = await addFromUrl(title, url)
      handlePlay(video)
    },
    [addFromUrl, handlePlay],
  )

  const handleAddFiles = useCallback(
    async (files: FileList) => {
      for (const file of Array.from(files)) {
        await addFromFile(file)
      }
    },
    [addFromFile],
  )

  const canPrev = currentIndex > 0
  const canNext = currentIndex >= 0 && currentIndex < playlist.queue.length - 1

  if (initializing) {
    return (
      <div className="login-screen">
        <div className="spinner" />
      </div>
    )
  }

  if (!user) {
    return <Login />
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1 className="brand">Streamer</h1>
        <div className="now-playing">
          {current ? (
            <>
              <button className="ghost-btn" onClick={playPrev} disabled={!canPrev} title="Anterior">
                ◀
              </button>
              <span className="now-title" title={current.url}>
                {current.title}
              </span>
              <span className={`badge badge-${current.type}`}>{typeLabel(current.type)}</span>
              <button className="ghost-btn" onClick={playNext} disabled={!canNext} title="Siguiente">
                ▶
              </button>
            </>
          ) : (
            <span className="now-title muted">Nada en reproducción</span>
          )}
        </div>
        <span className="user-label">{user.username}</span>
        <button className="primary-btn" onClick={() => setModalOpen(true)}>
          + Añadir
        </button>
        <button className="ghost-btn" onClick={() => void logout()}>
          Salir
        </button>
      </header>

      {playerError && (
        <div className="error-banner">
          <span>{playerError}</span>
          <button className="ghost-btn" onClick={() => setPlayerError(null)}>
            ✕
          </button>
        </div>
      )}

      <main className="main">
        <section className="player-area">
          {current ? (
            <Player key={current.id} video={current} onEnded={handleEnded} onError={setPlayerError} />
          ) : (
            <div className="player-empty">
              <p>Selecciona un video de la biblioteca para empezar.</p>
              <button className="primary-btn" onClick={() => setModalOpen(true)}>
                Añadir el primero
              </button>
            </div>
          )}
          <Library
            library={library}
            loading={loading}
            error={error}
            currentId={current?.id ?? null}
            onPlay={(video) => handlePlay(video)}
            onEnqueue={handleEnqueue}
            onRemove={(video) => void handleRemoveVideo(video)}
            onOpenAdd={() => setModalOpen(true)}
          />
        </section>
        <Playlist
          queue={playlist.queue}
          currentId={current?.id ?? null}
          onPlay={(video) => handlePlay(video, true)}
          onRemove={playlist.removeAt}
          onMove={playlist.move}
          onClear={playlist.clear}
        />
      </main>

      <AddSourceModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onAddUrl={handleAddUrl}
        onAddFiles={handleAddFiles}
      />
    </div>
  )
}
