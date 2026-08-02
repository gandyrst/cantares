import { useCallback, useEffect, useState } from 'react'
import type { Video } from '../types'
import { addVideo, fetchLibrary, removeVideo, uploadFile } from '../api'
import { detectVideoType } from '../utils/videoType'

export function useVideos() {
  const [library, setLibrary] = useState<Video[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      setError(null)
      setLoading(true)
      const items = await fetchLibrary()
      setLibrary(items)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar la biblioteca')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  const addFromUrl = useCallback(async (title: string, url: string) => {
    const video = await addVideo({ title, url, type: detectVideoType(url) })
    setLibrary((l) => [video, ...l])
    return video
  }, [])

  const addFromFile = useCallback(async (file: File) => {
    const video = await uploadFile(file)
    setLibrary((l) => [video, ...l])
    return video
  }, [])

  const remove = useCallback(async (id: string) => {
    await removeVideo(id)
    setLibrary((l) => l.filter((v) => v.id !== id))
  }, [])

  return { library, loading, error, reload, addFromUrl, addFromFile, remove }
}
