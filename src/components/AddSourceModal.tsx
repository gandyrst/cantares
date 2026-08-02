import { useEffect, useRef, useState } from 'react'

interface AddSourceModalProps {
  open: boolean
  onClose: () => void
  onAddUrl: (title: string, url: string) => Promise<void>
  onAddFiles: (files: FileList) => Promise<void>
}

export function AddSourceModal({ open, onClose, onAddUrl, onAddFiles }: AddSourceModalProps) {
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setTitle('')
      setUrl('')
      setError(null)
      setBusy(false)
    }
  }, [open])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    if (open) window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const submitUrl = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!url.trim()) return
    setBusy(true)
    setError(null)
    try {
      await onAddUrl(title.trim(), url.trim())
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al añadir')
    } finally {
      setBusy(false)
    }
  }

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    setBusy(true)
    setError(null)
    try {
      await onAddFiles(files)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al subir archivos')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Añadir fuente</h2>
          <button className="icon-btn" onClick={onClose} title="Cerrar">
            ✕
          </button>
        </div>

        {error && <p className="error-text">{error}</p>}

        <form onSubmit={submitUrl} className="modal-form">
          <label className="field">
            <span>Título (opcional)</span>
            <input
              type="text"
              placeholder="Mi video favorito"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label className="field">
            <span>URL del video</span>
            <input
              type="text"
              placeholder="https://www.youtube.com/watch?v=…  |  .mp4  |  .m3u8  |  .mpd"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              autoFocus
            />
          </label>
          <button type="submit" className="primary-btn" disabled={busy || !url.trim()}>
            {busy ? 'Añadiendo…' : 'Añadir URL'}
          </button>
        </form>

        <div className="modal-divider">
          <span>o</span>
        </div>

        <div
          className={`dropzone ${dragOver ? 'dragover' : ''}`}
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragOver(false)
            void handleFiles(e.dataTransfer.files)
          }}
        >
          <p>Arrastra videos aquí o haz clic para seleccionar</p>
          <p className="dropzone-hint">MP4, WebM, MKV, MOV… se suben al servidor local</p>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="video/*,.mkv,.m4v,.mov"
          multiple
          hidden
          onChange={(e) => void handleFiles(e.target.files)}
        />
      </div>
    </div>
  )
}
