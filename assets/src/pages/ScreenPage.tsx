import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  BadgeCheck,
  Check,
  Loader2,
  RefreshCw,
  Sparkles,
  WifiOff,
} from 'lucide-react'
import { Brand } from '../components/Brand'
import { Confetti } from '../components/Confetti'
import { ProgressBar } from '../components/ProgressBar'
import { QrCode } from '../components/QrCode'
import { assetUrl } from '../lib/assets'
import type { HealthLevel, PublicStats } from '../lib/api'
import {
  formatAge,
  formatClock,
  formatDateTime,
  formatNumber,
  formatPercent,
  formatSigned,
  instagramUrl,
} from '../lib/format'
import { useAnimatedNumber } from '../lib/useAnimatedNumber'
import { useStats, type StatsResult } from '../lib/useStats'

function ScreenBackdrop({ celebration = false }: { celebration?: boolean }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-night" />
      <div
        className={`absolute -left-[15%] -top-[35%] h-[85vw] w-[85vw] rounded-full blur-3xl ${
          celebration
            ? 'bg-[radial-gradient(circle_at_center,rgba(255,107,74,0.44),transparent_62%)]'
            : 'bg-[radial-gradient(circle_at_center,rgba(255,107,74,0.24),transparent_64%)]'
        }`}
      />
      <div
        className={`absolute -right-[10%] top-[4%] h-[72vw] w-[72vw] rounded-full blur-3xl ${
          celebration
            ? 'bg-[radial-gradient(circle_at_center,rgba(225,61,138,0.4),transparent_62%)]'
            : 'bg-[radial-gradient(circle_at_center,rgba(225,61,138,0.2),transparent_66%)]'
        }`}
      />
      <div
        className={`absolute bottom-[-40%] left-[20%] h-[75vw] w-[75vw] rounded-full blur-3xl ${
          celebration
            ? 'bg-[radial-gradient(circle_at_center,rgba(124,92,255,0.34),transparent_64%)]'
            : 'bg-[radial-gradient(circle_at_center,rgba(124,92,255,0.17),transparent_66%)]'
        }`}
      />
      <div className="absolute inset-0 bg-grid opacity-60" />
      <span className="absolute -right-[4vw] top-[12%] select-none font-sans text-[52vw] font-bold leading-none tracking-[-0.09em] text-white/[0.02]">
        100K
      </span>
    </div>
  )
}

function ScreenClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])
  return <span className="tabular-nums">{formatClock(now)}</span>
}

function ScreenHeader({ level, ageSeconds }: { level: HealthLevel | null; ageSeconds: number | null }) {
  const delayed = level === 'delayed'
  return (
    <header className="flex shrink-0 items-center justify-between gap-[2vw]">
      <Brand size="lg" href={null} />
      <div className="flex items-center gap-[1.4vw]">
        {level ? (
          <span
            className={`inline-flex items-center gap-[0.6vw] rounded-full border px-[1.2vw] py-[0.75vh] text-[1.05vw] font-medium ${
              delayed
                ? 'border-amber/30 bg-amber/10 text-amber'
                : 'border-emerald-400/25 bg-emerald-400/10 text-emerald-200'
            }`}
          >
            <span className={`h-[0.7vw] w-[0.7vw] rounded-full ${delayed ? 'bg-amber' : 'animate-pulse bg-emerald-400'}`} />
            {delayed ? 'Actualizando datos' : 'En directo'}
            {ageSeconds !== null ? ` · ${formatAge(ageSeconds)}` : ''}
          </span>
        ) : null}
        <span className="text-[1.45vw] font-medium text-mist">
          <ScreenClock />
        </span>
      </div>
    </header>
  )
}

function ScreenQr({ username }: { username: string }) {
  return (
    <aside className="flex shrink-0 flex-col items-center gap-[1.5vh]">
      <div className="rounded-[1.6vw] bg-cream p-[0.9vw] shadow-[0_25px_90px_-30px_rgba(255,107,74,0.75)]">
        <QrCode value={instagramUrl(username)} size={440} className="h-[20vh] w-[20vh]" />
      </div>
      <div className="text-center">
        <p className="text-[1.15vw] font-semibold uppercase tracking-[0.18em] text-cream">Escanea y síguenos</p>
        <p className="mt-[0.4vh] text-[1.05vw] text-mist">@{username}</p>
      </div>
    </aside>
  )
}

function ScreenFooter({ data, ageSeconds }: { data: PublicStats; ageSeconds: number | null }) {
  return (
    <footer className="flex shrink-0 items-center justify-between gap-[2vw] text-[0.95vw] text-mist/65">
      <span>
        {data.health.level === 'fresh' ? 'Actualizado' : 'Última lectura'} {formatAge(ageSeconds ?? 0)} ·{' '}
        {formatDateTime(data.health.lastSuccessAt)}
      </span>
      <span>Datos públicos de Instagram · @{data.profile.username}</span>
    </footer>
  )
}

function ScreenReconnect({ stats }: { stats: StatsResult }) {
  const lastSuccessAt = stats.data?.health.lastSuccessAt ?? null
  return (
    <div className="screen-mode relative flex h-screen w-screen flex-col items-center justify-center overflow-hidden bg-night text-center text-cream">
      <ScreenBackdrop />
      <div className="relative z-10 flex flex-col items-center px-[5vw]">
        <div className="relative flex h-[16vh] w-[16vh] items-center justify-center">
          <span className="absolute h-full w-full rounded-full border border-white/10 animate-pulse-ring" />
          <span className="absolute h-full w-full rounded-full border border-white/10 animate-pulse-ring [animation-delay:700ms]" />
          <span className="relative grid h-[8vh] w-[8vh] place-items-center rounded-full border border-white/10 bg-white/[0.05] text-coral">
            {stats.loading ? <Loader2 size={44} className="animate-spin" /> : <WifiOff size={42} />}
          </span>
        </div>
        <p className="kicker mt-[3vh]">@{stats.data?.profile.username ?? 'hoy_extremadura'}</p>
        <h1 className="mt-[2vh] font-serif text-[4.2vw] font-bold leading-tight">
          {stats.loading ? 'Conectando con Instagram…' : 'Reconectando con Instagram…'}
        </h1>
        <p className="mt-[2vh] max-w-[54vw] text-[1.5vw] leading-relaxed text-mist">
          No mostramos una cifra que no podamos garantizar como actual. El contador volverá solo en cuanto llegue una
          lectura nueva.
        </p>
        {lastSuccessAt ? (
          <p className="mt-[1.5vh] text-[1.05vw] text-mist/60">
            Último dato correcto: {formatDateTime(lastSuccessAt)}
          </p>
        ) : null}
        {!stats.loading ? (
          <button
            type="button"
            onClick={() => void stats.refresh()}
            className="screen-cursor mt-[4vh] inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-[1.8vw] py-[1.2vh] text-[1.2vw] text-cream"
          >
            <RefreshCw size={18} />
            Reintentar ahora
          </button>
        ) : null}
      </div>
    </div>
  )
}

function ScreenCelebration({
  data,
  level,
  ageSeconds,
}: {
  data: PublicStats
  level: HealthLevel
  ageSeconds: number | null
}) {
  const { profile } = data
  const displayName = profile.fullName || profile.username
  const verified = profile.isVerified

  return (
    <div className="screen-mode relative h-screen w-screen overflow-hidden bg-night text-cream">
      <ScreenBackdrop celebration />
      <Confetti density={190} />
      <div className="relative z-10 flex h-full w-full flex-col px-[3.8vw] py-[2.6vh]">
        <ScreenHeader level={level} ageSeconds={ageSeconds} />

        <main className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-[4vw] py-[1.5vh]">
          <div className="min-w-0">
            <div className="flex items-center gap-[1.4vw]">
              <div className="relative rounded-full bg-gradient-to-tr from-amber via-coral to-magenta p-[2px]">
                <img
                  src={assetUrl('avatar.jpg')}
                  alt={`Avatar de ${displayName}`}
                  className="h-[7vh] w-[7vh] rounded-full border-2 border-night object-cover"
                />
                {verified ? (
                  <span className="absolute -bottom-[0.3vh] -right-[0.3vw] grid h-[2.8vh] w-[2.8vh] place-items-center rounded-full border-2 border-night bg-[#3897f0] text-white">
                    <Check size={16} strokeWidth={3} />
                  </span>
                ) : null}
              </div>
              <div>
                <p className="flex items-center gap-[0.5vw] text-[1.55vw] font-semibold text-cream">
                  {displayName}
                  {verified ? <BadgeCheck size={22} className="text-[#5ab0ff]" /> : null}
                </p>
                <p className="text-[1.25vw] text-mist">@{profile.username} · hito conseguido</p>
              </div>
            </div>

            <h1 className="gradient-number mt-[2.4vh] font-sans text-[15.5vw] font-bold leading-[0.78] tracking-[-0.075em] tabular-nums">
              100.000
            </h1>
            <p className="mt-[0.8vh] font-serif text-[7vw] font-bold italic leading-none tracking-tight text-cream">
              gracias
            </p>

            <p className="mt-[2.2vh] max-w-[58vw] text-[1.55vw] leading-relaxed text-mist">
              {displayName} ya es una comunidad de más de cien mil personas en Instagram. Gracias por leernos, por
              seguirnos y por hacerlo posible.
            </p>

            <div className="mt-[2.2vh] inline-flex flex-wrap items-center gap-[0.6vw] rounded-full border border-white/10 bg-white/[0.055] px-[1.5vw] py-[1vh] text-[1.35vw] text-cream">
              <Sparkles size={18} className="text-amber" />
              {data.reached ? (
                <>
                  Y seguimos sumando:{' '}
                  <strong className="font-semibold tabular-nums">{formatNumber(profile.followers)}</strong>
                  <span className="text-mist">seguidores</span>
                </>
              ) : (
                <>
                  Ahora mismo: <strong className="font-semibold tabular-nums">{formatNumber(profile.followers)}</strong>
                  <span className="text-mist">seguidores</span>
                </>
              )}
            </div>
          </div>

          <ScreenQr username={profile.username} />
        </main>

        {level === 'delayed' ? (
          <div className="mb-[1vh] inline-flex w-fit items-center gap-[0.5vw] rounded-full border border-amber/25 bg-amber/[0.08] px-[1.2vw] py-[0.8vh] text-[1.05vw] text-amber">
            <AlertTriangle size={16} />
            Actualizando datos · última lectura {formatAge(ageSeconds ?? 0)}
          </div>
        ) : null}

        <ScreenFooter data={data} ageSeconds={ageSeconds} />
      </div>
    </div>
  )
}

export function ScreenPage() {
  const stats = useStats(30_000)
  const { data, level, ageSeconds, loading } = stats
  const animated = useAnimatedNumber(data?.profile.followers ?? 0, 900)

  if (loading && !data) {
    return <ScreenReconnect stats={stats} />
  }

  if (!data || level === 'offline' || level === null) {
    return <ScreenReconnect stats={stats} />
  }

  if (data.celebration.active) {
    return <ScreenCelebration data={data} level={level} ageSeconds={ageSeconds} />
  }

  const { profile, stats: growth } = data
  const reached = data.reached
  const label7 = growth.trackingDays >= 7 ? 'Últimos 7 días' : 'Desde el inicio'

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-night text-cream">
      <ScreenBackdrop />
      <div className="screen-mode relative z-10 flex h-full w-full flex-col px-[3.8vw] py-[2.6vh]">
        <ScreenHeader level={level} ageSeconds={ageSeconds} />

        <main className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-[4vw] py-[1.5vh]">
          <div className="min-w-0">
            <div className="flex items-center gap-[1.4vw]">
              <div className="relative rounded-full bg-gradient-to-tr from-amber via-coral to-magenta p-[2px]">
                <img
                  src={assetUrl('avatar.jpg')}
                  alt={`Avatar de ${profile.fullName || profile.username}`}
                  className="h-[6.5vh] w-[6.5vh] rounded-full border-2 border-night object-cover"
                />
                {profile.isVerified ? (
                  <span className="absolute -bottom-[0.3vh] -right-[0.3vw] grid h-[2.6vh] w-[2.6vh] place-items-center rounded-full border-2 border-night bg-[#3897f0] text-white">
                    <Check size={14} strokeWidth={3} />
                  </span>
                ) : null}
              </div>
              <div>
                <p className="flex items-center gap-[0.5vw] text-[1.55vw] font-semibold text-cream">
                  {profile.fullName || profile.username}
                  {profile.isVerified ? <BadgeCheck size={22} className="text-[#5ab0ff]" /> : null}
                </p>
                <p className="text-[1.25vw] text-mist">@{profile.username} · HOY Extremadura en Instagram</p>
              </div>
            </div>

            <p className="mt-[3.2vh] text-[1.45vw] font-semibold uppercase tracking-[0.24em] text-coral">
              {reached ? '100K superados · seguimos creciendo' : 'Camino a los 100.000'}
            </p>

            <span
              aria-hidden="true"
              className="gradient-number mt-[1vh] shrink-0 font-sans text-[17.5vw] font-bold leading-[0.78] tracking-[-0.08em] tabular-nums"
            >
              {formatNumber(animated)}
            </span>
            <span className="sr-only">{formatNumber(profile.followers)} seguidores en Instagram</span>

            <div className="mt-[3vh] max-w-[66vw]">
              <div className="flex items-center justify-between gap-[2vw] text-[1.45vw] text-mist">
                <span>
                  {reached ? (
                    <>
                      <strong className="font-semibold text-cream">Objetivo cumplido</strong> · seguimos sumando
                    </>
                  ) : (
                    <>
                      Faltan <strong className="font-semibold text-cream">{formatNumber(data.remaining)}</strong> para
                      los 100.000
                    </>
                  )}
                </span>
                <span className="font-semibold tabular-nums text-cream">{formatPercent(data.progress)}</span>
              </div>
              <ProgressBar progress={data.progress} heightClass="h-[1.3vh]" className="mt-[1.2vh]" />
            </div>

            <div className="mt-[3vh] flex flex-wrap items-center gap-x-[2.4vw] gap-y-[1vh] text-[1.3vw] text-mist">
              <span>
                Hoy <strong className="font-semibold tabular-nums text-cream">{formatSigned(growth.today)}</strong>
              </span>
              <span className="h-[1.6vh] w-px bg-white/15" />
              <span>
                {label7}{' '}
                <strong className="font-semibold tabular-nums text-cream">{formatSigned(growth.last7Days)}</strong>
              </span>
              {profile.posts !== null ? (
                <>
                  <span className="h-[1.6vh] w-px bg-white/15" />
                  <span>
                    Publicaciones{' '}
                    <strong className="font-semibold tabular-nums text-cream">{formatNumber(profile.posts)}</strong>
                  </span>
                </>
              ) : null}
            </div>
          </div>

          <ScreenQr username={profile.username} />
        </main>

        {level === 'delayed' ? (
          <div className="mb-[1vh] inline-flex w-fit items-center gap-[0.5vw] rounded-full border border-amber/25 bg-amber/[0.08] px-[1.2vw] py-[0.8vh] text-[1.05vw] text-amber">
            <AlertTriangle size={16} />
            Actualizando datos · última lectura {formatAge(ageSeconds ?? 0)}
          </div>
        ) : null}

        <ScreenFooter data={data} ageSeconds={ageSeconds} />
      </div>
    </div>
  )
}
