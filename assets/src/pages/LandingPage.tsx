import { useState, type ReactNode } from 'react'
import {
  AlertTriangle,
  ArrowUpRight,
  BadgeCheck,
  CalendarDays,
  Check,
  Clock3,
  Copy,
  Images,
  Loader2,
  RefreshCw,
  Share2,
  Sparkles,
  TrendingUp,
  Users,
  WifiOff,
} from 'lucide-react'
import { Brand } from '../components/Brand'
import { InstagramIcon } from '../components/icons'
import { Confetti } from '../components/Confetti'
import { ProgressBar } from '../components/ProgressBar'
import { Sparkline } from '../components/Sparkline'
import { assetUrl } from '../lib/assets'
import type { HealthLevel, PublicStats } from '../lib/api'
import {
  formatAge,
  formatDateTime,
  formatNumber,
  formatPercent,
  formatShortDate,
  formatSigned,
  instagramUrl,
} from '../lib/format'
import { useAnimatedNumber } from '../lib/useAnimatedNumber'
import { useStats, type StatsResult } from '../lib/useStats'

function useShare() {
  const [copied, setCopied] = useState(false)

  const share = async (): Promise<void> => {
    const url = `${window.location.origin}/`
    const payload = {
      title: 'IG100K HOY',
      text: 'HOY Extremadura camino de los 100.000 seguidores en Instagram',
      url,
    }
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share(payload)
        return
      }
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return
      }
      try {
        await navigator.clipboard.writeText(url)
        setCopied(true)
        window.setTimeout(() => setCopied(false), 2200)
      } catch {
        // El navegador no permite portapapeles; no bloqueamos la experiencia.
      }
    }
  }

  return { share, copied }
}

function Backdrop({ celebration = false }: { celebration?: boolean }) {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-night" />
      <div
        className={`absolute -left-[18%] -top-[28%] h-[72vw] max-h-[920px] w-[72vw] max-w-[920px] rounded-full blur-3xl animate-float-slow ${
          celebration
            ? 'bg-[radial-gradient(circle_at_center,rgba(255,107,74,0.42),transparent_64%)]'
            : 'bg-[radial-gradient(circle_at_center,rgba(255,107,74,0.24),transparent_66%)]'
        }`}
      />
      <div
        className={`absolute -right-[12%] top-[6%] h-[62vw] max-h-[820px] w-[62vw] max-w-[820px] rounded-full blur-3xl animate-float-slower ${
          celebration
            ? 'bg-[radial-gradient(circle_at_center,rgba(225,61,138,0.38),transparent_64%)]'
            : 'bg-[radial-gradient(circle_at_center,rgba(225,61,138,0.2),transparent_66%)]'
        }`}
      />
      <div
        className={`absolute bottom-[-30%] left-[22%] h-[62vw] max-h-[760px] w-[62vw] max-w-[760px] rounded-full blur-3xl ${
          celebration
            ? 'bg-[radial-gradient(circle_at_center,rgba(124,92,255,0.34),transparent_66%)]'
            : 'bg-[radial-gradient(circle_at_center,rgba(124,92,255,0.16),transparent_68%)]'
        }`}
      />
      <div className="absolute inset-0 bg-grid opacity-70" />
      <span className="absolute -right-[3vw] top-[16%] select-none font-sans text-[40vw] font-bold leading-none tracking-[-0.09em] text-white/[0.022]">
        100K
      </span>
      <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-night to-transparent" />
    </div>
  )
}

function SiteHeader({ username }: { username: string }) {
  return (
    <header className="relative z-20 mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-5 py-6 sm:px-8 sm:py-7">
      <Brand />
      <a
        href={instagramUrl(username)}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.045] px-4 py-2.5 text-xs font-medium text-cream transition hover:border-coral/50 hover:bg-white/[0.085]"
      >
        <InstagramIcon size={15} className="text-coral" />
        <span className="hidden sm:inline">Seguir a</span> @{username}
      </a>
    </header>
  )
}

function SiteFooter() {
  return (
    <footer className="relative z-10 mt-auto border-t border-white/10 px-5 py-7 sm:px-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 text-xs text-mist/80 sm:flex-row sm:items-center sm:justify-between">
        <p>
          <span className="font-semibold tracking-[0.18em] text-cream">IG100K</span>
          <span className="text-mist/55"> · HOY Extremadura en Instagram</span>
        </p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <a href="/pantalla" className="transition hover:text-cream">
            Pantalla redacción
          </a>
          <a href="/admin" className="transition hover:text-cream">
            Acceso redacción
          </a>
          <span className="text-mist/50">Datos públicos · Europe/Madrid</span>
        </div>
      </div>
    </footer>
  )
}

function FreshnessBadge({ level, ageSeconds }: { level: HealthLevel; ageSeconds: number | null }) {
  const delayed = level === 'delayed'
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-medium ${
        delayed
          ? 'border-amber/30 bg-amber/10 text-amber'
          : 'border-emerald-400/20 bg-emerald-400/10 text-emerald-200'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${delayed ? 'bg-amber' : 'animate-pulse bg-emerald-400'}`} />
      {delayed ? 'Actualizando datos' : 'En directo'}
      {ageSeconds !== null ? ` · ${formatAge(ageSeconds)}` : ''}
    </span>
  )
}

function ProfileCard({ data }: { data: PublicStats }) {
  const { profile } = data
  const displayName = profile.fullName || profile.username

  return (
    <aside className="relative mx-auto w-full max-w-md lg:mx-0">
      <div
        aria-hidden="true"
        className="absolute -inset-5 rounded-[3rem] bg-gradient-to-br from-coral/25 via-magenta/10 to-violet/25 blur-3xl"
      />
      <div className="glass-card relative rounded-[2rem] p-6 sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <span className="chip">
            <BadgeCheck size={13} className="text-coral" />
            Perfil verificado
          </span>
          <InstagramIcon size={19} className="text-mist/70" />
        </div>

        <div className="mt-6 flex items-center gap-4">
          <div className="relative shrink-0 rounded-full bg-gradient-to-tr from-amber via-coral to-magenta p-[2px]">
            <img
              src={assetUrl('avatar.jpg')}
              alt={`Avatar de ${displayName}`}
              width={80}
              height={80}
              className="h-20 w-20 rounded-full border-2 border-night object-cover"
            />
            {profile.isVerified ? (
              <span className="absolute -bottom-1 -right-1 grid h-7 w-7 place-items-center rounded-full border-2 border-night bg-[#3897f0] text-white">
                <Check size={14} strokeWidth={3} />
              </span>
            ) : null}
          </div>
          <div className="min-w-0">
            <p className="truncate font-serif text-2xl font-bold leading-tight text-cream">{displayName}</p>
            <p className="mt-1 truncate text-sm text-mist">@{profile.username}</p>
          </div>
        </div>

        {profile.biography ? (
          <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-mist">{profile.biography}</p>
        ) : null}

        <dl className="mt-6 grid grid-cols-3 gap-2 border-t border-white/10 pt-5 text-center">
          <div>
            <dt className="text-[10px] font-medium uppercase tracking-[0.14em] text-mist/70">Publicaciones</dt>
            <dd className="mt-1.5 font-sans text-xl font-bold tabular-nums text-cream">
              {profile.posts !== null ? formatNumber(profile.posts) : '—'}
            </dd>
          </div>
          <div className="border-x border-white/10">
            <dt className="text-[10px] font-medium uppercase tracking-[0.14em] text-mist/70">Seguidores</dt>
            <dd className="mt-1.5 font-sans text-xl font-bold tabular-nums text-cream">
              {formatNumber(profile.followers)}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] font-medium uppercase tracking-[0.14em] text-mist/70">Siguiendo</dt>
            <dd className="mt-1.5 font-sans text-xl font-bold tabular-nums text-cream">
              {profile.following !== null ? formatNumber(profile.following) : '—'}
            </dd>
          </div>
        </dl>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4 text-[11px] text-mist/75">
          <span className="inline-flex items-center gap-1.5">
            <Clock3 size={12} />
            Lectura: {formatDateTime(profile.checkedAt)}
          </span>
          <a
            href={instagramUrl(profile.username)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-medium text-cream transition hover:text-coral"
          >
            Ver perfil
            <ArrowUpRight size={13} />
          </a>
        </div>
      </div>
    </aside>
  )
}

function BigCounter({ followers }: { followers: number }) {
  const animated = useAnimatedNumber(followers)
  return (
    <>
      <span
        aria-hidden="true"
        className="gradient-number shrink-0 font-sans text-[clamp(4.4rem,16vw,11.5rem)] font-bold leading-[0.78] tracking-[-0.075em] tabular-nums"
      >
        {formatNumber(animated)}
      </span>
      <span className="sr-only">{formatNumber(followers)} seguidores en Instagram</span>
    </>
  )
}

function PrimaryActions({ username, compact = false }: { username: string; compact?: boolean }) {
  const { share, copied } = useShare()
  return (
    <div className="flex flex-wrap items-center justify-center gap-3 sm:justify-start">
      <a
        href={instagramUrl(username)}
        target="_blank"
        rel="noreferrer"
        className={`btn-primary ${compact ? 'px-5 py-2.5 text-xs' : ''}`}
      >
        <InstagramIcon size={17} />
        Seguir a @{username}
      </a>
      <button type="button" onClick={() => void share()} className={`btn-ghost ${compact ? 'px-5 py-2.5 text-xs' : ''}`}>
        {copied ? <Check size={16} className="text-emerald-300" /> : <Share2 size={16} />}
        {copied ? 'Enlace copiado' : 'Compartir'}
      </button>
    </div>
  )
}

function Hero({ data, level, ageSeconds }: { data: PublicStats; level: HealthLevel; ageSeconds: number | null }) {
  const { profile, celebration } = data
  const reached = data.reached
  const isPostMilestone = reached && !celebration.active

  return (
    <section className="relative mx-auto grid w-full max-w-7xl items-center gap-12 px-5 pb-16 pt-4 sm:px-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-14 lg:pb-24 lg:pt-8">
      <div className="min-w-0">
        <div className="inline-flex flex-wrap items-center gap-2">
          <span className="chip border-coral/25 bg-coral/10 text-coral">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-coral opacity-75" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-coral" />
            </span>
            {isPostMilestone ? '100K superados' : 'En directo'} · @{profile.username}
          </span>
        </div>

        <h1 className="mt-6 max-w-3xl font-serif text-[clamp(2.7rem,5.8vw,5.5rem)] font-bold leading-[0.98] tracking-[-0.035em] text-cream">
          {isPostMilestone ? (
            <>
              Ya somos más de <span className="text-gradient">100.000</span>
            </>
          ) : (
            <>
              Camino a los <span className="text-gradient">100.000</span>
            </>
          )}
        </h1>

        <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-mist sm:text-base">
          {isPostMilestone
            ? 'HOY Extremadura ha superado los 100.000 seguidores en Instagram y la comunidad sigue creciendo. Gracias por formar parte.'
            : 'La comunidad de HOY Extremadura en Instagram está a punto de hacer historia. Este contador refleja los seguidores reales de la cuenta, actualizados automáticamente.'}
        </p>

        <div className="mt-9 sm:mt-11">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-mist/70">
              Seguidores en Instagram
            </p>
            <FreshnessBadge level={level} ageSeconds={ageSeconds} />
          </div>

          <div className="mt-5 flex flex-wrap items-end gap-x-5 gap-y-2 sm:mt-6">
            <BigCounter followers={profile.followers} />
            <span className="pb-2 text-xs font-medium uppercase tracking-[0.18em] text-mist/60">
              seguidores
            </span>
          </div>

          <div className="mt-8 max-w-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-mist">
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
            <ProgressBar progress={data.progress} className="mt-3" />
            <div className="mt-2 flex justify-between text-[10px] font-medium uppercase tracking-[0.16em] text-mist/45">
              <span>Comunidad HOY</span>
              <span>100.000</span>
            </div>
          </div>
        </div>

        {level === 'delayed' ? (
          <div className="mt-6 inline-flex max-w-xl items-start gap-2 rounded-2xl border border-amber/25 bg-amber/[0.07] px-4 py-3 text-xs leading-relaxed text-amber">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" />
            <span>
              El último dato tiene {formatAge(ageSeconds ?? 0).replace('hace ', '')}. Seguimos mostrando la última
              lectura conocida mientras se recupera la actualización.
            </span>
          </div>
        ) : null}

        <div className="mt-8">
          <PrimaryActions username={profile.username} />
        </div>
      </div>

      <ProfileCard data={data} />
    </section>
  )
}

function MetricCard({
  icon: Icon,
  label,
  value,
  hint,
  tone = 'neutral',
}: {
  icon: typeof TrendingUp
  label: string
  value: string
  hint: string
  tone?: 'neutral' | 'positive' | 'negative'
}) {
  const valueColor =
    tone === 'positive' ? 'text-emerald-300' : tone === 'negative' ? 'text-rose-300' : 'text-cream'
  return (
    <article className="glass-card rounded-[1.75rem] p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-mist/70">{label}</p>
        <span className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-coral">
          <Icon size={16} />
        </span>
      </div>
      <p className={`mt-4 font-sans text-4xl font-bold leading-none tracking-tight tabular-nums ${valueColor}`}>
        {value}
      </p>
      <p className="mt-3 text-xs leading-relaxed text-mist/75">{hint}</p>
    </article>
  )
}

function PulseSection({ data }: { data: PublicStats }) {
  const { profile, stats } = data
  const daily = stats.daily
  const firstDate = daily.length > 0 ? daily[0].date : null
  const lastDate = daily.length > 0 ? daily[daily.length - 1].date : null
  const last7Label = stats.trackingDays >= 7 ? 'Últimos 7 días' : 'Desde el inicio'
  const last7Hint =
    stats.trackingDays >= 7
      ? 'Seguidores ganados en los últimos siete días.'
      : `Llevamos ${stats.trackingDays} ${stats.trackingDays === 1 ? 'día' : 'días'} de histórico.`
  const toneToday = stats.today > 0 ? 'positive' : stats.today < 0 ? 'negative' : 'neutral'
  const tone7 = stats.last7Days > 0 ? 'positive' : stats.last7Days < 0 ? 'negative' : 'neutral'

  return (
    <section className="relative mx-auto w-full max-w-7xl px-5 pb-16 sm:px-8 lg:pb-20">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="kicker">El pulso de la cuenta</p>
          <h2 className="mt-2 font-serif text-3xl font-bold tracking-tight text-cream sm:text-4xl">
            Crecimiento en directo
          </h2>
        </div>
        <p className="max-w-xs text-xs leading-relaxed text-mist/65">
          Datos públicos de Instagram agrupados por día en horario peninsular.
        </p>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          icon={TrendingUp}
          label="Hoy"
          value={formatSigned(stats.today)}
          hint="Variación de seguidores desde el inicio del día."
          tone={toneToday}
        />
        <MetricCard
          icon={CalendarDays}
          label={last7Label}
          value={formatSigned(stats.last7Days)}
          hint={last7Hint}
          tone={tone7}
        />
        <MetricCard
          icon={Images}
          label="Publicaciones"
          value={profile.posts !== null ? formatNumber(profile.posts) : '—'}
          hint="Publicaciones totales de la cuenta en Instagram."
        />
        <MetricCard
          icon={Users}
          label="Siguiendo"
          value={profile.following !== null ? formatNumber(profile.following) : '—'}
          hint={`Cuentas a las que sigue @${profile.username}.`}
        />
      </div>

      <div className="glass-card mt-4 rounded-[2rem] p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-mist/65">Evolución reciente</p>
            <h3 className="mt-1.5 font-serif text-2xl font-bold text-cream">Cada día más cerca</h3>
          </div>
          {daily.length > 1 ? (
            <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.035] px-3 py-1.5 text-[11px] text-mist">
              <Sparkles size={13} className="text-amber" />
              {formatNumber(minValue(daily))} → {formatNumber(profile.followers)} seguidores
            </div>
          ) : daily.length === 1 ? (
            <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.035] px-3 py-1.5 text-[11px] text-mist">
              <Sparkles size={13} className="text-amber" />
              Primer dato: {formatNumber(profile.followers)} seguidores
            </div>
          ) : null}
        </div>

        <Sparkline points={daily} className="mt-5" />

        {daily.length > 1 ? (
          <div className="mt-3 flex items-center justify-between text-[10px] font-medium uppercase tracking-[0.16em] text-mist/50">
            <span>{firstDate ? formatShortDate(firstDate) : ''}</span>
            <span>{lastDate ? formatShortDate(lastDate) : ''}</span>
          </div>
        ) : null}
      </div>
    </section>
  )
}

function minValue(points: PublicStats['stats']['daily']): number {
  return points.reduce((min, point) => Math.min(min, point.followers), points[0]?.followers ?? 0)
}

function ClosingCta({ data }: { data: PublicStats }) {
  const { profile, reached } = data
  return (
    <section className="relative mx-auto w-full max-w-7xl px-5 pb-16 sm:px-8 lg:pb-24">
      <div className="relative overflow-hidden rounded-[2.25rem] border border-white/10 bg-gradient-to-br from-[#1c1018] via-[#180f16] to-[#100e1c] px-6 py-10 sm:px-10 sm:py-12">
        <div
          aria-hidden="true"
          className="absolute -right-16 -top-24 h-72 w-72 rounded-full bg-coral/30 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-32 left-1/3 h-64 w-64 rounded-full bg-violet/25 blur-3xl"
        />
        <div className="relative flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <p className="kicker">La comunidad de HOY Extremadura</p>
            <h2 className="mt-3 font-serif text-3xl font-bold tracking-tight text-cream sm:text-4xl">
              {reached ? 'Gracias por hacerlo posible. Seguimos creciendo.' : 'Ayúdanos a llegar a los 100.000.'}
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-mist sm:text-base">
              {reached
                ? 'Este hito es de toda la comunidad que cada día nos lee, comparte y sigue en Instagram.'
                : 'Cada seguidor cuenta. Síguenos en Instagram y acompáñanos en este camino.'}
            </p>
          </div>
          <PrimaryActions username={profile.username} />
        </div>
      </div>
    </section>
  )
}

function ReconnectState({ stats }: { stats: StatsResult }) {
  const offlineData = stats.data
  const lastSuccessAt = offlineData?.health.lastSuccessAt ?? null

  return (
    <main className="relative z-10 mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-5 py-16 text-center sm:px-8">
      <div className="relative mx-auto flex h-32 w-32 items-center justify-center">
        <span className="absolute h-32 w-32 rounded-full border border-white/10 animate-pulse-ring" />
        <span className="absolute h-32 w-32 rounded-full border border-white/10 animate-pulse-ring [animation-delay:700ms]" />
        <span className="relative grid h-16 w-16 place-items-center rounded-full border border-white/10 bg-white/[0.05] text-coral">
          {stats.loading ? <Loader2 size={26} className="animate-spin" /> : <WifiOff size={25} />}
        </span>
      </div>

      <p className="kicker mt-6">@{offlineData?.profile.username ?? 'hoy_extremadura'}</p>
      <h1 className="mt-4 font-serif text-4xl font-bold leading-tight tracking-tight text-cream sm:text-5xl">
        {stats.loading ? 'Conectando con Instagram…' : 'Reconectando con Instagram…'}
      </h1>
      <p className="mt-4 max-w-lg text-sm leading-relaxed text-mist sm:text-base">
        {stats.error && !offlineData
          ? 'No hemos podido consultar el contador. Lo intentaremos de nuevo automáticamente.'
          : 'No mostramos una cifra que no podamos garantizar como actual. El contador volverá solo en cuanto llegue una lectura nueva.'}
      </p>

      {lastSuccessAt ? (
        <p className="mt-3 text-xs text-mist/65">
          Último dato correcto: {formatDateTime(lastSuccessAt)}
          {stats.ageSeconds !== null ? ` · ${formatAge(stats.ageSeconds)}` : ''}
        </p>
      ) : null}

      {!stats.loading ? (
        <button type="button" onClick={() => void stats.refresh()} className="btn-ghost mt-8">
          <RefreshCw size={15} />
          Reintentar ahora
        </button>
      ) : null}
    </main>
  )
}

function CelebrationView({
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

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden">
      <Backdrop celebration />
      <Confetti density={160} />
      <div className="relative z-10 flex min-h-screen flex-col">
        <SiteHeader username={profile.username} />

        <main className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-5 pb-16 pt-4 text-center sm:px-8">
          <div className="relative rounded-full bg-gradient-to-tr from-amber via-coral to-magenta p-[2px] shadow-[0_0_70px_-12px_rgba(255,107,74,0.7)]">
            <img
              src={assetUrl('avatar.jpg')}
              alt={`Avatar de ${displayName}`}
              width={88}
              height={88}
              className="h-[88px] w-[88px] rounded-full border-[3px] border-night object-cover"
            />
            {profile.isVerified ? (
              <span className="absolute -bottom-1 -right-1 grid h-8 w-8 place-items-center rounded-full border-2 border-night bg-[#3897f0] text-white">
                <Check size={16} strokeWidth={3} />
              </span>
            ) : null}
          </div>

          <p className="kicker mt-7 text-amber">@{profile.username} · hito conseguido</p>

          <h1 className="gradient-number mx-auto mt-4 font-sans text-[clamp(4rem,15vw,11.5rem)] font-bold leading-[0.8] tracking-[-0.07em] tabular-nums">
            100.000
          </h1>
          <p className="mt-3 font-serif text-[clamp(2.6rem,7vw,5.5rem)] font-bold italic leading-none tracking-tight text-cream">
            gracias
          </p>

          <p className="mt-6 max-w-2xl text-base leading-relaxed text-mist sm:text-lg">
            {displayName} ya es una comunidad de más de cien mil personas en Instagram. Gracias por leernos, por
            seguirnos y por hacerlo posible.
          </p>

          <div className="mt-7 inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-white/10 bg-white/[0.055] px-5 py-2.5 text-sm text-cream backdrop-blur">
            <Sparkles size={15} className="text-amber" />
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

          {level === 'delayed' ? (
            <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-amber/25 bg-amber/[0.08] px-4 py-2 text-xs text-amber">
              <AlertTriangle size={14} />
              Actualizando datos · última lectura {formatAge(ageSeconds ?? 0)}
            </div>
          ) : null}

          <div className="mt-9">
            <PrimaryActions username={profile.username} />
          </div>
        </main>

        <SiteFooter />
      </div>
    </div>
  )
}

export function LandingPage() {
  const stats = useStats(30_000)
  const { data, level, ageSeconds, loading, error } = stats

  if (loading && !data) {
    return (
      <div className="relative flex min-h-screen flex-col">
        <Backdrop />
        <SiteHeader username="hoy_extremadura" />
        <ReconnectState stats={stats} />
        <SiteFooter />
      </div>
    )
  }

  if (!data || level === 'offline') {
    return (
      <div className="relative flex min-h-screen flex-col">
        <Backdrop />
        <SiteHeader username={data?.profile.username ?? 'hoy_extremadura'} />
        <ReconnectState stats={stats} />
        <SiteFooter />
      </div>
    )
  }

  if (data.celebration.active && level !== null) {
    return <CelebrationView data={data} level={level} ageSeconds={ageSeconds} />
  }

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden">
      <Backdrop />
      <SiteHeader username={data.profile.username} />
      <main className="relative z-10 flex-1">
        {level !== null ? <Hero data={data} level={level} ageSeconds={ageSeconds} /> : null}
        <PulseSection data={data} />
        <ClosingCta data={data} />
      </main>
      <SiteFooter />
      {error ? (
        <div className="pointer-events-none fixed bottom-4 left-1/2 z-40 -translate-x-1/2 rounded-full border border-amber/25 bg-night/95 px-4 py-2 text-xs text-amber shadow-2xl">
          Sin conexión momentánea con el servidor; reintentando…
        </div>
      ) : null}
    </div>
  )
}
