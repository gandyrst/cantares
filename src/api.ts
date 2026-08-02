import type { Video, VideoType } from './types'

const API = '/api'

export interface AddVideoInput {
  title?: string
  url: string
  type?: VideoType
  source?: Video['source']
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { credentials: 'same-origin', ...init })
  if (res.status === 401) {
    window.dispatchEvent(new Event('auth:unauthorized'))
    throw new Error('Sesión expirada. Inicia sesión de nuevo.')
  }
  if (!res.ok) {
    let message = `Error ${res.status}`
    try {
      const body = (await res.json()) as { error?: string }
      if (body.error) message = body.error
    } catch {
      /* noop */
    }
    throw new Error(message)
  }
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

export interface AuthUser {
  username: string
}

export function loginRequest(username: string, password: string): Promise<AuthUser> {
  return request<AuthUser>(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })
}

export function logoutRequest(): Promise<void> {
  return request<void>(`${API}/auth/logout`, { method: 'POST' })
}

export function meRequest(): Promise<AuthUser> {
  return request<AuthUser>(`${API}/auth/me`)
}

export function fetchLibrary(): Promise<Video[]> {
  return request<Video[]>(`${API}/library`)
}

export function fetchPlaylist(): Promise<Video[]> {
  return request<Video[]>(`${API}/playlist`)
}

export function addVideo(input: AddVideoInput): Promise<Video> {
  return request<Video>(`${API}/videos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
}

export function removeVideo(id: string): Promise<void> {
  return request<void>(`${API}/videos/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

export function savePlaylist(items: Video[]): Promise<Video[]> {
  return request<Video[]>(`${API}/playlist`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(items),
  })
}

export function uploadFile(file: File): Promise<Video> {
  const form = new FormData()
  form.append('file', file)
  return request<Video>(`${API}/upload`, {
    method: 'POST',
    body: form,
  })
}
