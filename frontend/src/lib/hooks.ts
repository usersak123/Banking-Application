import { useCallback, useEffect, useState } from 'react'
import { api } from './api'

/** Loads a URL when the component appears (and again when `path` changes). Call reload() to refresh. */
export function useLoad<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const reload = useCallback(async () => {
    if (!path) return
    setLoading(true); setError('')
    try { setData(await api<T>(path)) }
    catch (e) { setError((e as Error).message) }
    finally { setLoading(false) }
  }, [path])

  useEffect(() => { void reload() }, [reload])
  return { data, error, loading, reload }
}
