export type HealthLevel = 'fresh' | 'delayed' | 'offline'

export type DailyPoint = {
  date: string
  followers: number
  change: number
}

export type PublicProfile = {
  username: string
  fullName: string | null
  biography: string | null
  followers: number
  following: number | null
  posts: number | null
  profilePicUrl: string | null
  isVerified: boolean
  checkedAt: string
}

export type PublicStats = {
  goal: number
  reached: boolean
  remaining: number
  progress: number
  profile: PublicProfile
  celebration: {
    active: boolean
    reachedAt: string | null
  }
  stats: {
    today: number
    last7Days: number
    trackingDays: number
    trackingSince: string
    daily: DailyPoint[]
  }
  health: {
    level: HealthLevel
    stale: boolean
    lastSuccessAt: string
    ageSeconds: number
    staleAfterSeconds: number
    offlineAfterSeconds: number
  }
  serverTime: string
}

export type FetchLogEntry = {
  id: number
  started_at: string
  finished_at: string
  ok: boolean
  source: string | null
  http_status: number | null
  error: string | null
  duration_ms: number
}

export type CelebrationOverride = 'auto' | 'on' | 'off'

export type AdminStatus = {
  stats: PublicStats | null
  settings: {
    celebrationOverride: CelebrationOverride
    reachedAt: string | null
    celebrationActive: boolean
  }
  fetchLog: FetchLogEntry[]
  snapshotsCount: number
  config: {
    username: string
    goal: number
    fetchIntervalMinutes: number
    staleAfterMinutes: number
    offlineAfterMinutes: number
    cronTokenConfigured: boolean
    adminConfigured: boolean
  }
}

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

async function request<T extends object = Record<string, never>>(path: string, options: RequestInit = {}): Promise<T & { ok: boolean; error?: string }> {
  let response: Response
  try {
    response = await fetch(path, {
      credentials: 'same-origin',
      cache: 'no-store',
      ...options,
      headers: {
        Accept: 'application/json',
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers ?? {}),
      },
    })
  } catch {
    throw new ApiError('No se pudo conectar con el servidor.', 0)
  }

  let payload: (T & { ok?: boolean; error?: string }) | null = null
  try {
    payload = (await response.json()) as T & { ok?: boolean; error?: string }
  } catch {
    throw new ApiError('El servidor no devolvió una respuesta válida.', response.status)
  }

  if (!response.ok || payload.ok === false) {
    throw new ApiError(payload.error ?? `Error HTTP ${response.status}.`, response.status)
  }

  return payload as T & { ok: boolean; error?: string }
}

export async function fetchPublicStats(): Promise<PublicStats | null> {
  const payload = await request<{ data: PublicStats | null }>('/api/stats')
  return payload.data ?? null
}

export async function fetchAdminSession(): Promise<{ authenticated: boolean; csrfToken: string | null }> {
  const payload = await request<{ authenticated: boolean; csrfToken: string | null }>('/api/admin/session')
  return {
    authenticated: Boolean(payload.authenticated),
    csrfToken: payload.csrfToken ?? null,
  }
}

export async function loginAdmin(password: string): Promise<{ authenticated: boolean; csrfToken: string | null }> {
  const payload = await request<{ authenticated: boolean; csrfToken: string | null }>('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ password }),
  })
  return {
    authenticated: Boolean(payload.authenticated),
    csrfToken: payload.csrfToken ?? null,
  }
}

export async function logoutAdmin(csrfToken: string): Promise<void> {
  await request('/api/admin/logout', {
    method: 'POST',
    headers: { 'X-CSRF-Token': csrfToken },
  })
}

export async function fetchAdminStatus(): Promise<AdminStatus> {
  const payload = await request<{ data: AdminStatus }>('/api/admin/status')
  return payload.data
}

export type RefreshResult = {
  ok: boolean
  skipped: boolean
  reason?: string
  followers?: number
  fetched_at?: string
  error?: string
  message?: string
}

export async function forceAdminRefresh(csrfToken: string): Promise<RefreshResult> {
  const payload = await request<{ result: RefreshResult; data: AdminStatus }>('/api/admin/refresh', {
    method: 'POST',
    headers: { 'X-CSRF-Token': csrfToken },
  })
  return payload.result
}

export async function setAdminCelebration(
  mode: CelebrationOverride,
  csrfToken: string,
): Promise<{ mode: CelebrationOverride; data: AdminStatus }> {
  const payload = await request<{ mode: CelebrationOverride; data: AdminStatus }>('/api/admin/celebration', {
    method: 'POST',
    headers: { 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({ mode }),
  })
  return { mode: payload.mode, data: payload.data }
}
