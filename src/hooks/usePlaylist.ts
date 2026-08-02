import { useCallback, useEffect, useState } from 'react'
import type { Video } from '../types'
import { fetchPlaylist, savePlaylist } from '../api'

export function usePlaylist() {
  const [queue, setQueue] = useState<Video[]>([])
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    fetchPlaylist()
      .then(setQueue)
      .catch(() => {})
      .finally(() => setLoaded(true))
  }, [])

  const update = useCallback((fn: (prev: Video[]) => Video[]) => {
    setQueue((prev) => {
      const next = fn(prev)
      void savePlaylist(next).catch(() => {})
      return next
    })
  }, [])

  const replace = useCallback(
    (items: Video[]) => update(() => items),
    [update],
  )

  const enqueue = useCallback(
    (item: Video) => update((prev) => [...prev, item]),
    [update],
  )

  const removeAt = useCallback(
    (id: string) => update((prev) => prev.filter((v) => v.id !== id)),
    [update],
  )

  const move = useCallback(
    (from: number, to: number) =>
      update((prev) => {
        if (from < 0 || from >= prev.length || to < 0 || to >= prev.length || from === to) {
          return prev
        }
        const next = [...prev]
        const [item] = next.splice(from, 1)
        next.splice(to, 0, item)
        return next
      }),
    [update],
  )

  const clear = useCallback(() => update(() => []), [update])

  return { queue, loaded, replace, enqueue, removeAt, move, clear }
}
