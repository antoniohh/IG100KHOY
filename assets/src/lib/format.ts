const percentFormatter = new Intl.NumberFormat('es-ES', {
  style: 'percent',
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
})
const shortDateFormatter = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' })
const dateTimeFormatter = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Madrid',
})
const timeFormatter = new Intl.DateTimeFormat('es-ES', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  timeZone: 'Europe/Madrid',
})

export function formatNumber(value: number): string {
  const rounded = Math.round(value)
  const sign = rounded < 0 ? '−' : ''
  const digits = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${sign}${digits}`
}

export function formatSigned(value: number): string {
  const rounded = Math.round(value)
  if (rounded > 0) return `+${formatNumber(rounded)}`
  if (rounded < 0) return `−${formatNumber(Math.abs(rounded))}`
  return '0'
}

export function formatPercent(fraction: number): string {
  return percentFormatter.format(Math.min(1, Math.max(0, fraction)))
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return dateTimeFormatter.format(date)
}

export function formatClock(date: Date): string {
  return timeFormatter.format(date)
}

export function formatShortDate(isoDate: string): string {
  const date = new Date(`${isoDate}T12:00:00Z`)
  if (Number.isNaN(date.getTime())) return isoDate
  return shortDateFormatter.format(date)
}

export function formatAge(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds))
  if (safe < 60) return 'hace unos segundos'
  const minutes = Math.floor(safe / 60)
  if (minutes < 60) return `hace ${minutes} min`
  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60
  if (hours < 24) {
    return remainingMinutes > 0 ? `hace ${hours} h ${remainingMinutes} min` : `hace ${hours} h`
  }
  const days = Math.floor(hours / 24)
  return `hace ${days} d`
}

export function instagramUrl(username: string): string {
  return `https://www.instagram.com/${encodeURIComponent(username)}/`
}

export function shareUrl(): string {
  return window.location.origin + '/'
}
