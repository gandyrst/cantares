import express from 'express'
import type { NextFunction, Request, Response } from 'express'
import cors from 'cors'
import multer from 'multer'
import path from 'node:path'
import fs from 'node:fs'
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const DATA_DIR = path.join(ROOT, 'data')
const MEDIA_DIR = path.join(ROOT, 'media')
const DIST_DIR = path.join(ROOT, 'dist')
const LIBRARY_FILE = path.join(DATA_DIR, 'library.json')
const PLAYLIST_FILE = path.join(DATA_DIR, 'playlist.json')
const USERS_FILE = path.join(DATA_DIR, 'users.json')
const SESSION_COOKIE = 'streamer_sid'
const SESSION_DAYS = 7

for (const dir of [DATA_DIR, MEDIA_DIR]) {
  fs.mkdirSync(dir, { recursive: true })
}

interface User {
  username: string
  salt: string
  hash: string
}

const sessions = new Map<string, { username: string; expires: number }>()

function hashPassword(password: string, salt: string): string {
  return scryptSync(password, salt, 64).toString('hex')
}

function ensureDefaultUser() {
  if (fs.existsSync(USERS_FILE)) return
  const salt = randomBytes(16).toString('hex')
  const user: User = { username: 'admin', salt, hash: hashPassword('admin', salt) }
  writeJson(USERS_FILE, [user])
  console.log('[auth] Usuario por defecto creado: admin / admin')
  console.log('[auth] Cambia la contraseña con: pnpm passwd')
}

function readUsers(): User[] {
  return readJson<User[]>(USERS_FILE, [])
}

function parseCookies(header?: string): Record<string, string> {
  const out: Record<string, string> = {}
  if (!header) return out
  for (const part of header.split(';')) {
    const i = part.indexOf('=')
    if (i > -1) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim())
  }
  return out
}

function getSession(req: Request): { username: string } | null {
  const token = parseCookies(req.headers.cookie)[SESSION_COOKIE]
  if (!token) return null
  const session = sessions.get(token)
  if (!session || session.expires < Date.now()) {
    sessions.delete(token)
    return null
  }
  return { username: session.username }
}

function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!getSession(req)) {
    res.status(401).json({ error: 'No autorizado' })
    return
  }
  next()
}

function clearCookie(res: Response) {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`,
  )
}

export type VideoType = 'youtube' | 'vimeo' | 'dailymotion' | 'hls' | 'dash' | 'file'

export interface Video {
  id: string
  title: string
  url: string
  type: VideoType
  source: 'url' | 'local' | 'sample'
  addedAt: string
}

const VIDEO_EXTENSIONS = new Set([
  '.mp4', '.webm', '.ogg', '.ogv', '.mov', '.mkv', '.m4v', '.mpd', '.m3u8', '.ts',
])

function readJson<T>(file: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf-8')) as T
  } catch {
    return fallback
  }
}

function writeJson(file: string, data: unknown) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify(data, null, 2))
}

const SAMPLE_VIDEOS: Video[] = [
  {
    id: 'sample-yt',
    title: 'YouTube — Never Gonna Give You Up',
    url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    type: 'youtube',
    source: 'sample',
    addedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'sample-hls',
    title: 'HLS — Big Buck Bunny (stream de prueba)',
    url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
    type: 'hls',
    source: 'sample',
    addedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'sample-dash',
    title: 'DASH — Big Buck Bunny (stream de prueba)',
    url: 'https://dash.akamaized.net/akamai/bbb_30fps/bbb_30fps.mpd',
    type: 'dash',
    source: 'sample',
    addedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'sample-mp4',
    title: 'MP4 directo — Big Buck Bunny',
    url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    type: 'file',
    source: 'sample',
    addedAt: '2026-01-01T00:00:00.000Z',
  },
]

function readLibrary(): Video[] {
  if (!fs.existsSync(LIBRARY_FILE)) {
    writeJson(LIBRARY_FILE, SAMPLE_VIDEOS)
  }
  return readJson<Video[]>(LIBRARY_FILE, [])
}

function readPlaylist(): Video[] {
  return readJson<Video[]>(PLAYLIST_FILE, [])
}

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

function sanitizeName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]+/g, '_')
}

const app = express()
app.use(cors())
app.use(express.json({ limit: '2mb' }))

ensureDefaultUser()

app.get('/api/health', (_req, res) => {
  res.json({ ok: true })
})

app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body ?? {}
  if (typeof username !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'usuario y contraseña son obligatorios' })
    return
  }
  const user = readUsers().find((u) => u.username === username)
  if (!user) {
    res.status(401).json({ error: 'Credenciales incorrectas' })
    return
  }
  const hash = Buffer.from(hashPassword(password, user.salt), 'hex')
  const stored = Buffer.from(user.hash, 'hex')
  if (hash.length !== stored.length || !timingSafeEqual(hash, stored)) {
    res.status(401).json({ error: 'Credenciales incorrectas' })
    return
  }
  const token = randomBytes(32).toString('hex')
  sessions.set(token, { username, expires: Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000 })
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_DAYS * 24 * 60 * 60}`,
  )
  res.json({ username })
})

app.post('/api/auth/logout', (_req, res) => {
  const token = parseCookies(_req.headers.cookie)[SESSION_COOKIE]
  if (token) sessions.delete(token)
  clearCookie(res)
  res.status(204).end()
})

app.get('/api/auth/me', (req, res) => {
  const session = getSession(req)
  if (!session) {
    res.status(401).json({ error: 'No autorizado' })
    return
  }
  res.json({ username: session.username })
})

app.use('/api/library', requireAuth)
app.use('/api/playlist', requireAuth)
app.use('/api/videos', requireAuth)
app.use('/api/upload', requireAuth)
app.use('/api/media', requireAuth)
app.use('/media', requireAuth)

app.get('/api/library', (_req, res) => {
  res.json(readLibrary())
})

app.get('/api/playlist', (_req, res) => {
  res.json(readPlaylist())
})

app.post('/api/videos', (req, res) => {
  const { title, url, type, source } = req.body ?? {}
  if (typeof url !== 'string' || !url.trim()) {
    res.status(400).json({ error: 'url es obligatoria' })
    return
  }
  const video: Video = {
    id: makeId(),
    title: typeof title === 'string' && title.trim() ? title.trim() : url,
    url: url.trim(),
        type: typeof type === 'string' ? (type as VideoType) : 'file',
    source: source === 'local' || source === 'sample' ? source : 'url',
    addedAt: new Date().toISOString(),
  }
  const library = readLibrary()
  library.unshift(video)
  writeJson(LIBRARY_FILE, library)
  res.status(201).json(video)
})

app.delete('/api/videos/:id', (req, res) => {
  const { id } = req.params
  writeJson(LIBRARY_FILE, readLibrary().filter((v) => v.id !== id))
  writeJson(PLAYLIST_FILE, readPlaylist().filter((v) => v.id !== id))
  res.status(204).end()
})

app.put('/api/playlist', (req, res) => {
  const items = req.body
  if (!Array.isArray(items)) {
    res.status(400).json({ error: 'se esperaba un array' })
    return
  }
  writeJson(PLAYLIST_FILE, items)
  res.json(items)
})

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, MEDIA_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname)
      const base = sanitizeName(path.basename(file.originalname, ext))
      cb(null, `${base}${ext}`)
    },
  }),
  limits: { fileSize: 1024 * 1024 * 1024 },
})

app.post('/api/upload', upload.single('file'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'no se recibió ningún archivo' })
    return
  }
  const url = `/media/${encodeURIComponent(req.file.filename)}`
  const video: Video = {
    id: makeId(),
    title: req.file.originalname,
    url,
    type: 'file',
    source: 'local',
    addedAt: new Date().toISOString(),
  }
  const library = readLibrary()
  library.unshift(video)
  writeJson(LIBRARY_FILE, library)
  res.status(201).json(video)
})

app.get('/api/media', (_req, res) => {
  const files = fs.readdirSync(MEDIA_DIR).filter((f) => VIDEO_EXTENSIONS.has(path.extname(f).toLowerCase()))
  res.json(files.map((f) => `/media/${encodeURIComponent(f)}`))
})

app.use(
  '/media',
  express.static(MEDIA_DIR, {
    acceptRanges: true,
    setHeaders: (res, filePath) => {
      res.setHeader('Accept-Ranges', 'bytes')
      res.setHeader('Content-Type', getMime(filePath))
    },
  }),
)

function getMime(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase()
  const mime: Record<string, string> = {
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.ogg': 'video/ogg',
    '.ogv': 'video/ogg',
    '.mov': 'video/quicktime',
    '.mkv': 'video/x-matroska',
    '.m4v': 'video/mp4',
    '.mpd': 'application/dash+xml',
    '.m3u8': 'application/vnd.apple.mpegurl',
    '.ts': 'video/mp2t',
  }
  return mime[ext] ?? 'application/octet-stream'
}

if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR))
  app.get(/^(?!\/api|\/media).*/, (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'))
  })
}

const PORT = Number(process.env.PORT ?? 3001)
app.listen(PORT, () => {
  console.log(`Servidor en http://localhost:${PORT}`)
})