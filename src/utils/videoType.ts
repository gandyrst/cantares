import type { VideoType } from '../types'

export function detectVideoType(url: string): VideoType {
  const u = url.trim().toLowerCase()
  if (/(youtube\.com|youtu\.be)/.test(u)) return 'youtube'
  if (u.includes('vimeo.com')) return 'vimeo'
  if (u.includes('dailymotion.com')) return 'dailymotion'
  if (u.includes('.m3u8')) return 'hls'
  if (u.includes('.mpd')) return 'dash'
  return 'file'
}

const EXTENSION_LABEL: Record<VideoType, string> = {
  youtube: 'YouTube',
  vimeo: 'Vimeo',
  dailymotion: 'Dailymotion',
  hls: 'HLS',
  dash: 'DASH',
  file: 'Directo',
}

export function typeLabel(type: VideoType): string {
  return EXTENSION_LABEL[type]
}

export function isExternal(url: string): boolean {
  return /^https?:\/\//i.test(url)
}
