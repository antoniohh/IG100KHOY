export function ProgressBar({
  progress,
  className = '',
  heightClass = 'h-2.5',
}: {
  progress: number
  className?: string
  heightClass?: string
}) {
  const clamped = Math.min(1, Math.max(0, progress))
  const width = clamped <= 0 ? 0 : Math.max(1.2, clamped * 100)

  return (
    <div
      className={`relative w-full overflow-hidden rounded-full border border-white/10 bg-white/[0.06] ${heightClass} ${className}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 100)}
    >
      <div
        className="relative h-full rounded-full bg-gradient-to-r from-[#ffc06b] via-coral to-magenta shadow-[0_0_24px_rgba(255,107,74,0.65)] transition-[width] duration-1000 ease-out"
        style={{ width: `${width}%` }}
      >
        <span className="absolute inset-y-0 right-0 w-16 -translate-x-[-10%] bg-gradient-to-r from-transparent to-white/30 blur-[1px]" />
      </div>
    </div>
  )
}
