import { useCallback, useEffect, useState } from 'react'
import { fetchPublicStats, type HealthLevel, type PublicStats } from './api'

type StatsState = {
  data: PublicStats | null
  loading: boolean
  error: string | null
  receivedAt: number
}

export type StatsResult = StatsState & {
  ageSeconds: number | null
  level: HealthLevel | null
  refresh: () => Promise<void>
}

export function useStats(intervalMs = 30_000): StatsResult {
  const [state, setState] = useState<StatsState>({
    data: null,
    loading: true,
    error: null,
    receivedAt: Date.now(),
  })
  const [now, setNow] = useState(Date.now())

  const load = useCallback(async (): Promise<void> => {
    try {
      const data = await fetchPublicStats()
      setState({
        data,
        loading: false,
        error: null,
        receivedAt: Date.now(),
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No se pudo consultar el contador.'
      setState((previous) => ({
        ...previous,
        loading: false,
        error: message,
      }))
    }
  }, [])

  useEffect(() => {
    void load()
    const pollId = window.setInterval(() => {
      void load()
    }, intervalMs)
    const tickId = window.setInterval(() => {
      setNow(Date.now())
    }, 10_000)
    return () => {
      window.clearInterval(pollId)
      window.clearInterval(tickId)
    }
  }, [intervalMs, load])

  let ageSeconds: number | null = null
  let level: HealthLevel | null = null
  if (state.data) {
    const elapsed = Math.max(0, (now - state.receivedAt) / 1000)
    ageSeconds = state.data.health.ageSeconds + elapsed
    level =
      ageSeconds <= state.data.health.staleAfterSeconds
        ? 'fresh'
        : ageSeconds <= state.data.health.offlineAfterSeconds
          ? 'delayed'
          : 'offline'
  }

  return {
    ...state,
    ageSeconds,
    level,
    refresh: load,
  }
}
