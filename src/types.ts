export type VideoType = 'youtube' | 'vimeo' | 'dailymotion' | 'hls' | 'dash' | 'file'

export type VideoSource = 'url' | 'local' | 'sample'

export interface Video {
  id: string
  title: string
  url: string
  type: VideoType
  source: VideoSource
  addedAt: string
}
