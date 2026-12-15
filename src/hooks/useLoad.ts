import { useCallback, useEffect, useRef, useState } from 'react'

interface LoadState<T> {
  data: T | undefined
  error: string | null
  loading: boolean
  reload: () => void
}

interface Snapshot<T> {
  key: string | null
  data: T | undefined
  error: string | null
}

/**
 * Загрузка данных с повторным запросом при смене зависимостей.
 * Пока идёт новый запрос, на экране остаются прежние данные.
 */
export function useLoad<T>(loader: () => Promise<T>, deps: unknown[]): LoadState<T> {
  const [tick, setTick] = useState(0)
  const requestKey = `${JSON.stringify(deps)}#${tick}`
  const [snapshot, setSnapshot] = useState<Snapshot<T>>({ key: null, data: undefined, error: null })
  const loaderRef = useRef(loader)

  useEffect(() => {
    loaderRef.current = loader
  })

  useEffect(() => {
    let alive = true
    loaderRef
      .current()
      .then((data) => {
        if (alive) setSnapshot({ key: requestKey, data, error: null })
      })
      .catch((reason: unknown) => {
        if (!alive) return
        const error = reason instanceof Error ? reason.message : 'Не удалось загрузить данные.'
        setSnapshot((previous) => ({ key: requestKey, data: previous.data, error }))
      })
    return () => {
      alive = false
    }
  }, [requestKey])

  const reload = useCallback(() => setTick((value) => value + 1), [])
  return { data: snapshot.data, error: snapshot.error, loading: snapshot.key !== requestKey, reload }
}
