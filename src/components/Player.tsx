import { useCallback, useEffect, useRef, useState } from 'react'
import ReactPlayer from 'react-player'
import type { Video } from '../types'
import { formatTime } from '../utils/time'

const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]

interface PlayerProps {
  video: Video
  onEnded: () => void
  onError?: (message: string) => void
}

export function Player({ video, onEnded, onError }: PlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const playerRef = useRef<HTMLVideoElement>(null)
  const hideTimer = useRef<number | null>(null)

  const [playing, setPlaying] = useState(false)
  const [volume, setVolume] = useState(1)
  const [muted, setMuted] = useState(false)
  const [rate, setRate] = useState(1)
  const [progress, setProgress] = useState(0)
  const [duration, setDuration] = useState(0)
  const [buffered, setBuffered] = useState(0)
  const [controlsVisible, setControlsVisible] = useState(true)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [loading, setLoading] = useState(true)
  const playingRef = useRef(false)
  useEffect(() => {
    playingRef.current = playing
  }, [playing])

  useEffect(() => {
    setProgress(0)
    setDuration(0)
    setBuffered(0)
    setPlaying(true)
    setLoading(true)
  }, [video.id])

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  const showControls = useCallback(() => {
    setControlsVisible(true)
    if (hideTimer.current !== null) window.clearTimeout(hideTimer.current)
    hideTimer.current = window.setTimeout(() => {
      if (playingRef.current) setControlsVisible(false)
    }, 2500)
  }, [])

  useEffect(() => {
    showControls()
  }, [showControls])

  useEffect(() => {
    return () => {
      if (hideTimer.current !== null) window.clearTimeout(hideTimer.current)
    }
  }, [])

  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current
    if (!el) return
    if (document.fullscreenElement) {
      await document.exitFullscreen()
    } else {
      await el.requestFullscreen()
    }
  }, [])

  const togglePictureInPicture = useCallback(async () => {
    const el = playerRef.current
    if (el?.requestPictureInPicture) {
      try {
        await el.requestPictureInPicture()
      } catch {
        /* noop */
      }
    }
  }, [])

  const seek = useCallback((seconds: number) => {
    const el = playerRef.current
    if (el) el.currentTime = seconds
  }, [])

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA') {
        return
      }
      if (e.code === 'Space') {
        e.preventDefault()
        setPlaying((p) => !p)
      } else if (e.code === 'ArrowRight') {
        e.preventDefault()
        seek(progress + 10)
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault()
        seek(Math.max(0, progress - 10))
      } else if (e.code === 'KeyM') {
        setMuted((m) => !m)
      } else if (e.code === 'KeyF') {
        void toggleFullscreen()
      }
    },
    [progress, seek, toggleFullscreen],
  )

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  const config = video.type === 'youtube' ? { youtube: { rel: 0, fs: 0, disablekb: 1 } as const } : undefined

  return (
    <div
      ref={containerRef}
      className={`player ${controlsVisible ? 'controls-on' : 'controls-off'}`}
      onMouseMove={showControls}
      onMouseLeave={() => playing && setControlsVisible(false)}
    >
      <div className="player-stage" onClick={() => setPlaying((p) => !p)}>
        <ReactPlayer
          ref={playerRef}
          src={video.url}
          playing={playing}
          controls={false}
          volume={volume}
          muted={muted}
          playbackRate={rate}
          crossOrigin="anonymous"
          config={config}
          width="100%"
          height="100%"
          onStart={() => setLoading(false)}
          onCanPlay={() => setLoading(false)}
          onPlaying={() => setLoading(false)}
          onWaiting={() => setLoading(true)}
          onTimeUpdate={(e) => setProgress(e.currentTarget.currentTime)}
          onDurationChange={(e) => setDuration(e.currentTarget.duration || 0)}
          onProgress={(e) => {
            const el = e.currentTarget
            setBuffered(el.buffered.length ? el.buffered.end(el.buffered.length - 1) : 0)
          }}
          onEnded={onEnded}
          onError={() => {
            setLoading(false)
            onError?.('No se pudo reproducir este enlace. Revisa que la URL sea válida y permita CORS.')
          }}
        />
        {loading && (
          <div className="player-spinner">
            <div className="spinner" />
            <span>Cargando…</span>
          </div>
        )}
        {!playing && !loading && (
          <div className="player-poster">
            <span className="play-icon">▶</span>
          </div>
        )}
        <div className="player-title">{video.title}</div>
      </div>

      <div className="player-controls">
        <input
          type="range"
          className="seek-bar"
          min={0}
          max={duration || 0}
          step={0.1}
          value={progress}
          aria-label="Progreso"
          onChange={(e) => seek(Number(e.target.value))}
          style={{
            background: `linear-gradient(to right, #e50914 ${(duration ? (progress / duration) * 100 : 0)}%, rgba(255,255,255,0.25) ${(duration ? (progress / duration) * 100 : 0)}%, rgba(255,255,255,0.25) ${(duration ? (buffered / duration) * 100 : 0)}%, rgba(255,255,255,0.08) ${(duration ? (buffered / duration) * 100 : 0)}%)`,
          }}
        />

        <div className="controls-row">
          <div className="controls-left">
            <button
              className="icon-btn"
              onClick={(e) => {
                e.stopPropagation()
                seek(Math.max(0, progress - 10))
              }}
              title="Retroceder 10s"
            >
              -10
            </button>
            <button
              className="icon-btn play-btn"
              onClick={(e) => {
                e.stopPropagation()
                setPlaying((p) => !p)
              }}
              title={playing ? 'Pausar' : 'Reproducir'}
            >
              {playing ? '❚❚' : '▶'}
            </button>
            <button
              className="icon-btn"
              onClick={(e) => {
                e.stopPropagation()
                seek(Math.min(duration || 0, progress + 10))
              }}
              title="Avanzar 10s"
            >
              +10
            </button>
            <span className="time-label">
              {formatTime(progress)} / {formatTime(duration)}
            </span>
          </div>

          <div className="controls-right">
            <div className="volume-wrap">
              <button
                className="icon-btn"
                onClick={(e) => {
                  e.stopPropagation()
                  setMuted((m) => !m)
                }}
                title={muted ? 'Activar sonido' : 'Silenciar'}
              >
                {muted || volume === 0 ? '🔇' : volume < 0.5 ? '🔉' : '🔊'}
              </button>
              <input
                type="range"
                className="volume-bar"
                min={0}
                max={1}
                step={0.01}
                value={muted ? 0 : volume}
                aria-label="Volumen"
                onChange={(e) => {
                  const v = Number(e.target.value)
                  setVolume(v)
                  setMuted(v === 0)
                }}
              />
            </div>

            <select
              className="speed-select"
              value={rate}
              aria-label="Velocidad"
              onChange={(e) => setRate(Number(e.target.value))}
            >
              {SPEEDS.map((s) => (
                <option key={s} value={s}>
                  {s}x
                </option>
              ))}
            </select>

            <button
              className="icon-btn"
              onClick={(e) => {
                e.stopPropagation()
                void togglePictureInPicture()
              }}
              title="Ventana flotante (PiP)"
            >
              ⊞
            </button>
            <button
              className="icon-btn"
              onClick={(e) => {
                e.stopPropagation()
                void toggleFullscreen()
              }}
              title={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
            >
              {isFullscreen ? '⤡' : '⤢'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
