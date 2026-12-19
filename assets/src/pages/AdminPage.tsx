import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import {
  AlertTriangle,
  Check,
  Clock3,
  Database,
  ExternalLink,
  Loader2,
  Lock,
  LogOut,
  Monitor,
  RefreshCw,
  Settings,
  Sparkles,
  Users,
} from 'lucide-react'
import { Brand } from '../components/Brand'
import { InstagramIcon } from '../components/icons'
import {
  ApiError,
  fetchAdminSession,
  fetchAdminStatus,
  forceAdminRefresh,
  loginAdmin,
  logoutAdmin,
  setAdminCelebration,
  type AdminStatus,
  type CelebrationOverride,
  type HealthLevel,
  type PublicStats,
} from '../lib/api'
import {
  formatAge,
  formatDateTime,
  formatNumber,
  formatSigned,
  instagramUrl,
} from '../lib/format'

type BusyAction = 'refresh' | 'celebration' | 'logout' | null
type Notice = { tone: 'ok' | 'error'; text: string }

const OVERRIDES: Array<{ value: CelebrationOverride; label: string; hint: string }> = [
  { value: 'auto', label: 'Automático', hint: 'Se activa solo al alcanzar los 100.000.' },
  { value: 'on', label: 'Activar', hint: 'Fuerza la celebración ahora.' },
  { value: 'off', label: 'Desactivar', hint: 'Vuelve al contador normal.' },
]

function AdminBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-night" />
      <div className="absolute -left-[20%] -top-[30%] h-[70vw] max-h-[820px] w-[70vw] max-w-[820px] rounded-full bg-[radial-gradient(circle_at_center,rgba(255,107,74,0.16),transparent_66%)] blur-3xl" />
      <div className="absolute -right-[15%] top-[20%] h-[60vw] max-h-[720px] w-[60vw] max-w-[720px] rounded-full bg-[radial-gradient(circle_at_center,rgba(124,92,255,0.14),transparent_67%)] blur-3xl" />
      <div className="absolute inset-0 bg-grid opacity-45" />
    </div>
  )
}

function PanelCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`glass-card rounded-[1.75rem] p-5 sm:p-6 ${className}`}>{children}</section>
}

function CardTitle({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-mist/70">{children}</p>
      <span className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-coral">
        {icon}
      </span>
    </div>
  )
}

function levelFromAge(stats: PublicStats, ageSeconds: number): HealthLevel {
  if (ageSeconds <= stats.health.staleAfterSeconds) return 'fresh'
  if (ageSeconds <= stats.health.offlineAfterSeconds) return 'delayed'
  return 'offline'
}

const LEVEL_LABEL: Record<HealthLevel, string> = {
  fresh: 'Dato fresco',
  delayed: 'Con retraso',
  offline: 'Sin actualizar',
}

function LevelPill({ level }: { level: HealthLevel }) {
  const styles =
    level === 'fresh'
      ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-200'
      : level === 'delayed'
        ? 'border-amber/30 bg-amber/10 text-amber'
        : 'border-rose-400/30 bg-rose-400/10 text-rose-300'
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${styles}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {LEVEL_LABEL[level]}
    </span>
  )
}

function overrideLabel(mode: CelebrationOverride): string {
  if (mode === 'on') return 'Forzada activada'
  if (mode === 'off') return 'Forzada desactivada'
  return 'Automático'
}

export function AdminPage() {
  const [session, setSession] = useState<{ checking: boolean; authenticated: boolean; csrfToken: string | null }>({
    checking: true,
    authenticated: false,
    csrfToken: null,
  })
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [loginLoading, setLoginLoading] = useState(false)

  const [status, setStatus] = useState<AdminStatus | null>(null)
  const [statusLoadedAt, setStatusLoadedAt] = useState(Date.now())
  const [statusLoading, setStatusLoading] = useState(false)
  const [statusError, setStatusError] = useState('')
  const [busy, setBusy] = useState<BusyAction>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [now, setNow] = useState(() => Date.now())

  const applyUnauthenticated = useCallback(() => {
    setSession({ checking: false, authenticated: false, csrfToken: null })
    setStatus(null)
    setLoginError('La sesión ha caducado. Vuelve a introducir la clave.')
  }, [])

  const loadStatus = useCallback(async (): Promise<void> => {
    setStatusLoading(true)
    setStatusError('')
    try {
      const data = await fetchAdminStatus()
      setStatus(data)
      setStatusLoadedAt(Date.now())
      setNow(Date.now())
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        applyUnauthenticated()
      } else {
        setStatusError(error instanceof Error ? error.message : 'No se pudo cargar el estado del panel.')
      }
    } finally {
      setStatusLoading(false)
    }
  }, [applyUnauthenticated])

  useEffect(() => {
    let alive = true
    void fetchAdminSession()
      .then((result) => {
        if (!alive) return
        setSession({ checking: false, authenticated: result.authenticated, csrfToken: result.csrfToken })
      })
      .catch((error: unknown) => {
        if (!alive) return
        setSession({ checking: false, authenticated: false, csrfToken: null })
        setLoginError(error instanceof Error ? error.message : 'No se pudo comprobar la sesión.')
      })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (!session.authenticated) return
    void loadStatus()
    const pollId = window.setInterval(() => void loadStatus(), 30_000)
    const tickId = window.setInterval(() => setNow(Date.now()), 15_000)
    return () => {
      window.clearInterval(pollId)
      window.clearInterval(tickId)
    }
  }, [session.authenticated, loadStatus])

  const handleLogin = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    if (!password) {
      setLoginError('Introduce la clave de acceso.')
      return
    }
    setLoginLoading(true)
    setLoginError('')
    try {
      const result = await loginAdmin(password)
      setPassword('')
      setNotice(null)
      setSession({ checking: false, authenticated: result.authenticated, csrfToken: result.csrfToken })
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : 'No se pudo iniciar sesión.')
    } finally {
      setLoginLoading(false)
    }
  }

  const handleLogout = async (): Promise<void> => {
    if (!session.csrfToken || busy) return
    setBusy('logout')
    try {
      await logoutAdmin(session.csrfToken)
      setStatus(null)
      setNotice(null)
      setLoginError('')
      setSession({ checking: false, authenticated: false, csrfToken: null })
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        applyUnauthenticated()
      } else {
        setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'No se pudo cerrar sesión.' })
      }
    } finally {
      setBusy(null)
    }
  }

  const handleRefresh = async (): Promise<void> => {
    if (!session.csrfToken || busy) return
    setBusy('refresh')
    setNotice(null)
    try {
      const result = await forceAdminRefresh(session.csrfToken)
      if (result.ok) {
        const text = result.skipped
          ? result.reason === 'locked'
            ? 'Ya hay una actualización en curso.'
            : 'La última lectura es reciente; no hacía falta otra.'
          : `Contador actualizado: ${formatNumber(result.followers ?? 0)} seguidores.`
        setNotice({ tone: 'ok', text })
      } else {
        setNotice({ tone: 'error', text: result.error ?? 'No se pudo actualizar el contador.' })
      }
      try {
        const data = await fetchAdminStatus()
        setStatus(data)
        setStatusLoadedAt(Date.now())
        setNow(Date.now())
      } catch {
        // La próxima recarga del panel volverá a intentarlo.
      }
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        applyUnauthenticated()
      } else {
        setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'No se pudo actualizar.' })
      }
    } finally {
      setBusy(null)
    }
  }

  const handleCelebration = async (mode: CelebrationOverride): Promise<void> => {
    if (!session.csrfToken || busy) return
    setBusy('celebration')
    setNotice(null)
    try {
      const result = await setAdminCelebration(mode, session.csrfToken)
      setStatus(result.data)
      setStatusLoadedAt(Date.now())
      setNow(Date.now())
      const text =
        mode === 'auto'
          ? 'Modo automático activado.'
          : mode === 'on'
            ? 'Celebración activada manualmente.'
            : 'Celebración desactivada.'
      setNotice({ tone: 'ok', text })
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        applyUnauthenticated()
      } else {
        setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'No se pudo cambiar la celebración.' })
      }
    } finally {
      setBusy(null)
    }
  }

  const publicStats = status?.stats ?? null
  let ageSeconds: number | null = null
  let level: HealthLevel | null = null
  if (publicStats) {
    ageSeconds = publicStats.health.ageSeconds + Math.max(0, (now - statusLoadedAt) / 1000)
    level = levelFromAge(publicStats, ageSeconds)
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-night text-cream">
      <AdminBackdrop />
      <div className="relative z-10 flex min-h-screen flex-col">
        <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-6 sm:px-8">
          <Brand />
          <nav className="flex items-center gap-2 sm:gap-3">
            <a
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.035] px-3.5 py-2 text-xs text-mist transition hover:border-coral/40 hover:text-cream"
            >
              <ExternalLink size={13} />
              <span className="hidden sm:inline">Ver landing</span>
              <span className="sm:hidden">Landing</span>
            </a>
            <a
              href="/pantalla"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.035] px-3.5 py-2 text-xs text-mist transition hover:border-coral/40 hover:text-cream"
            >
              <Monitor size={13} />
              <span className="hidden sm:inline">Ver pantalla</span>
              <span className="sm:hidden">Pantalla</span>
            </a>
            {session.authenticated ? (
              <button
                type="button"
                onClick={() => void handleLogout()}
                disabled={busy !== null}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.035] px-3.5 py-2 text-xs text-mist transition hover:border-rose-400/40 hover:text-rose-200 disabled:opacity-50"
              >
                {busy === 'logout' ? <Loader2 size={13} className="animate-spin" /> : <LogOut size={13} />}
                Salir
              </button>
            ) : null}
          </nav>
        </header>

        {session.checking ? (
          <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-5 pb-16">
            <Loader2 size={28} className="animate-spin text-coral" />
            <p className="mt-4 text-sm text-mist">Comprobando sesión…</p>
          </main>
        ) : !session.authenticated ? (
          <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 pb-16 pt-4">
            <div className="glass-card rounded-[2rem] p-7 sm:p-8">
              <span className="chip border-coral/25 bg-coral/10 text-coral">
                <Lock size={12} />
                Acceso redacción
              </span>
              <h1 className="mt-5 font-serif text-3xl font-bold tracking-tight">Panel de control</h1>
              <p className="mt-2 text-sm leading-relaxed text-mist">
                Gestiona la celebración y fuerza la actualización del contador.
              </p>

              <form onSubmit={(event) => void handleLogin(event)} className="mt-6">
                <label htmlFor="admin-password" className="text-xs font-medium text-mist">
                  Clave de acceso
                </label>
                <input
                  id="admin-password"
                  type="password"
                  autoComplete="current-password"
                  autoFocus
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value)
                    if (loginError) setLoginError('')
                  }}
                  placeholder="Introduce la clave"
                  className="admin-input mt-2"
                  disabled={loginLoading}
                />
                {loginError ? (
                  <div
                    role="alert"
                    className="mt-4 flex items-start gap-2 rounded-2xl border border-rose-400/25 bg-rose-400/10 px-4 py-3 text-xs leading-relaxed text-rose-200"
                  >
                    <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                    <span>{loginError}</span>
                  </div>
                ) : null}
                <button type="submit" disabled={loginLoading} className="btn-primary mt-5 w-full">
                  {loginLoading ? <Loader2 size={17} className="animate-spin" /> : <Lock size={16} />}
                  {loginLoading ? 'Entrando…' : 'Entrar'}
                </button>
              </form>

              <p className="mt-5 text-[11px] leading-relaxed text-mist/55">
                La clave se configura en el servidor mediante <span className="font-medium text-mist/80">ADMIN_PASSWORD_HASH</span>.
                No hay usuarios ni registro.
              </p>
            </div>
          </main>
        ) : (
          <main className="mx-auto w-full max-w-6xl flex-1 px-5 pb-16 pt-2 sm:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="kicker">Redacción</p>
                <h1 className="mt-2 font-serif text-3xl font-bold tracking-tight sm:text-4xl">Panel de control</h1>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-mist">
                  Estado del contador, control de celebración y registro de lecturas de Instagram.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleRefresh()}
                disabled={busy !== null}
                className="btn-primary px-5 py-2.5 text-xs"
              >
                {busy === 'refresh' ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />}
                {busy === 'refresh' ? 'Actualizando…' : 'Actualizar ahora'}
              </button>
            </div>

            {notice ? (
              <div
                role={notice.tone === 'error' ? 'alert' : 'status'}
                className={`mt-5 flex items-start gap-2 rounded-2xl border px-4 py-3 text-sm ${
                  notice.tone === 'error'
                    ? 'border-rose-400/25 bg-rose-400/10 text-rose-200'
                    : 'border-emerald-400/25 bg-emerald-400/10 text-emerald-200'
                }`}
              >
                {notice.tone === 'error' ? (
                  <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                ) : (
                  <Check size={16} className="mt-0.5 shrink-0" />
                )}
                <span>{notice.text}</span>
              </div>
            ) : null}

            {statusError ? (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2 rounded-2xl border border-amber/25 bg-amber/[0.08] px-4 py-3 text-sm text-amber"
              >
                <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                <span>{statusError}</span>
              </div>
            ) : null}

            {!status ? (
              <div className="glass-card mt-6 flex items-center gap-3 rounded-[1.75rem] p-6 text-sm text-mist">
                <Loader2 size={18} className="animate-spin text-coral" />
                {statusLoading ? 'Cargando estado del panel…' : 'No hay datos disponibles todavía.'}
              </div>
            ) : (
              <>
                <div className="mt-6 grid gap-4 lg:grid-cols-3">
                  <PanelCard>
                    <CardTitle icon={<Users size={16} />}>Seguidores ahora</CardTitle>
                    <p className="mt-4 font-sans text-5xl font-bold leading-none tracking-tight tabular-nums text-cream">
                      {publicStats ? formatNumber(publicStats.profile.followers) : '—'}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      {level ? <LevelPill level={level} /> : <span className="chip">Sin lecturas</span>}
                      {publicStats ? (
                        <span className="text-[11px] text-mist/70">
                          {formatAge(ageSeconds ?? 0)}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-3 flex items-center gap-1.5 text-[11px] text-mist/60">
                      <Clock3 size={12} />
                      {publicStats
                        ? `Última lectura: ${formatDateTime(publicStats.health.lastSuccessAt)}`
                        : 'Pulsa «Actualizar ahora» para lanzar la primera lectura.'}
                    </p>
                  </PanelCard>

                  <PanelCard>
                    <CardTitle icon={<Sparkles size={16} />}>Celebración</CardTitle>
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                          status.settings.celebrationActive
                            ? 'border-coral/35 bg-coral/10 text-coral'
                            : 'border-white/10 bg-white/[0.04] text-mist'
                        }`}
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-current" />
                        {status.settings.celebrationActive ? 'Activa' : 'Inactiva'}
                      </span>
                      <span className="text-xs text-mist/70">{overrideLabel(status.settings.celebrationOverride)}</span>
                    </div>
                    <p className="mt-3 text-xs leading-relaxed text-mist/70">
                      {status.settings.celebrationActive
                        ? 'La landing y las pantallas están mostrando el modo «100.000 gracias».'
                        : status.settings.reachedAt
                          ? 'Hito alcanzado. La landing muestra el contador normal.'
                          : 'Se activará automáticamente al alcanzar los 100.000 seguidores.'}
                    </p>
                  </PanelCard>

                  <PanelCard>
                    <CardTitle icon={<Database size={16} />}>Crecimiento</CardTitle>
                    {publicStats ? (
                      <div className="mt-4 grid grid-cols-2 gap-3">
                        <div>
                          <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-mist/60">Hoy</p>
                          <p className="mt-1 font-sans text-2xl font-bold tabular-nums text-cream">
                            {formatSigned(publicStats.stats.today)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-mist/60">
                            {publicStats.stats.trackingDays >= 7 ? '7 días' : 'Desde el inicio'}
                          </p>
                          <p className="mt-1 font-sans text-2xl font-bold tabular-nums text-cream">
                            {formatSigned(publicStats.stats.last7Days)}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-4 text-sm text-mist">Todavía no hay serie histórica.</p>
                    )}
                    <p className="mt-4 text-[11px] text-mist/60">
                      {status.snapshotsCount} {status.snapshotsCount === 1 ? 'snapshot guardado' : 'snapshots guardados'} en SQLite.
                    </p>
                  </PanelCard>
                </div>

                <div className="mt-4 grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
                  <PanelCard>
                    <CardTitle icon={<Sparkles size={16} />}>Control de celebración</CardTitle>
                    <p className="mt-3 text-xs leading-relaxed text-mist/70">
                      Por defecto la celebración se activa sola al detectar 100.000 seguidores. Desde aquí puedes
                      forzarla o volver al contador normal.
                    </p>
                    <div
                      className="mt-5 grid gap-2 sm:grid-cols-3"
                      role="group"
                      aria-label="Modo de celebración"
                    >
                      {OVERRIDES.map((option) => {
                        const selected = status.settings.celebrationOverride === option.value
                        return (
                          <button
                            key={option.value}
                            type="button"
                            aria-pressed={selected}
                            disabled={busy !== null}
                            onClick={() => void handleCelebration(option.value)}
                            className={`rounded-2xl border px-4 py-3 text-left transition disabled:opacity-60 ${
                              selected
                                ? 'border-coral/60 bg-coral/10 shadow-[0_0_0_1px_rgba(255,107,74,0.25)]'
                                : 'border-white/10 bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.055]'
                            }`}
                          >
                            <span className="flex items-center justify-between gap-2">
                              <span className="text-sm font-semibold text-cream">{option.label}</span>
                              {selected ? <Check size={15} className="text-coral" /> : null}
                            </span>
                            <span className="mt-1.5 block text-[11px] leading-relaxed text-mist/70">{option.hint}</span>
                          </button>
                        )
                      })}
                    </div>
                    {busy === 'celebration' ? (
                      <p className="mt-4 flex items-center gap-2 text-xs text-mist">
                        <Loader2 size={14} className="animate-spin text-coral" />
                        Guardando modo de celebración…
                      </p>
                    ) : null}
                  </PanelCard>

                  <PanelCard>
                    <CardTitle icon={<Settings size={16} />}>Configuración</CardTitle>
                    <dl className="mt-4 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-mist/65">Cuenta</dt>
                        <dd>
                          <a
                            href={instagramUrl(status.config.username)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-cream hover:text-coral"
                          >
                            @{status.config.username}
                            <ExternalLink size={11} />
                          </a>
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-mist/65">Objetivo</dt>
                        <dd className="font-medium tabular-nums text-cream">{formatNumber(status.config.goal)}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-mist/65">Intervalo mínimo</dt>
                        <dd className="font-medium text-cream">{status.config.fetchIntervalMinutes} min</dd>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-mist/65">Aviso / sin datos</dt>
                        <dd className="font-medium text-cream">
                          {status.config.staleAfterMinutes} / {status.config.offlineAfterMinutes} min
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-mist/65">Token de cron</dt>
                        <dd
                          className={`font-medium ${status.config.cronTokenConfigured ? 'text-emerald-200' : 'text-amber'}`}
                        >
                          {status.config.cronTokenConfigured ? 'Configurado' : 'Sin configurar'}
                        </dd>
                      </div>
                    </dl>
                    <p className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-[11px] leading-relaxed text-mist/65">
                      Para actualizar sin depender de visitas, programa cron-job.org cada 10 min contra{' '}
                      <code className="font-mono text-mist/85">POST /api/refresh</code> con la cabecera{' '}
                      <code className="font-mono text-mist/85">X-Cron-Token</code>.
                    </p>
                  </PanelCard>
                </div>

                <section className="glass-card mt-4 overflow-hidden rounded-[1.75rem]">
                  <div className="flex flex-wrap items-end justify-between gap-3 p-5 pb-4 sm:p-6 sm:pb-4">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-mist/65">Actividad</p>
                      <h2 className="mt-1 font-serif text-2xl font-bold text-cream">Últimas lecturas</h2>
                    </div>
                    <span className="text-[11px] text-mist/55">20 intentos más recientes</span>
                  </div>

                  {status.fetchLog.length === 0 ? (
                    <p className="px-5 pb-6 text-sm text-mist sm:px-6">
                      Aún no hay intentos registrados. Pulsa «Actualizar ahora» o espera al cron.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[680px] text-left text-xs">
                        <thead>
                          <tr className="border-y border-white/10 bg-white/[0.025] text-[10px] uppercase tracking-[0.14em] text-mist/55">
                            <th className="px-5 py-3 font-medium sm:px-6">Fecha</th>
                            <th className="px-4 py-3 font-medium">Estado</th>
                            <th className="px-4 py-3 font-medium">Duración</th>
                            <th className="px-4 py-3 font-medium">HTTP</th>
                            <th className="px-4 py-3 pr-5 font-medium sm:pr-6">Detalle</th>
                          </tr>
                        </thead>
                        <tbody>
                          {status.fetchLog.map((entry) => (
                            <tr key={entry.id} className="border-b border-white/[0.06] last:border-b-0">
                              <td className="whitespace-nowrap px-5 py-3 text-mist/75 sm:px-6">
                                {formatDateTime(entry.started_at)}
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                    entry.ok
                                      ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-200'
                                      : 'border-rose-400/25 bg-rose-400/10 text-rose-200'
                                  }`}
                                >
                                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                                  {entry.ok ? 'OK' : 'Error'}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 tabular-nums text-mist/75">
                                {entry.duration_ms} ms
                              </td>
                              <td className="px-4 py-3 tabular-nums text-mist/75">{entry.http_status ?? '—'}</td>
                              <td className="max-w-md px-4 py-3 pr-5 text-mist/70 sm:pr-6">
                                <span className="line-clamp-2 break-words" title={entry.error ?? entry.source ?? ''}>
                                  {entry.error ?? entry.source ?? '—'}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </>
            )}

            <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-5 text-[11px] text-mist/45">
              <span className="inline-flex items-center gap-1.5">
                <InstagramIcon size={13} />
                IG100K HOY · Panel de redacción
              </span>
              <span>Datos públicos de Instagram · Europe/Madrid</span>
            </footer>
          </main>
        )}
      </div>
    </div>
  )
}
