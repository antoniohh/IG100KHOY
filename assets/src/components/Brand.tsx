import { assetUrl } from '../lib/assets'

type BrandSize = 'sm' | 'md' | 'lg'

const SIZES: Record<BrandSize, { mark: string; title: string; subtitle: string; gap: string }> = {
  sm: { mark: 'h-8 w-8', title: 'text-[13px]', subtitle: 'text-[8px] tracking-[0.24em]', gap: 'gap-2.5' },
  md: { mark: 'h-10 w-10', title: 'text-[15px]', subtitle: 'text-[9px] tracking-[0.26em]', gap: 'gap-3' },
  lg: { mark: 'h-12 w-12', title: 'text-lg', subtitle: 'text-[10px] tracking-[0.28em]', gap: 'gap-3.5' },
}

export function Brand({ size = 'md', href = '/' }: { size?: BrandSize; href?: string | null }) {
  const s = SIZES[size]
  const content = (
    <>
      <img
        src={assetUrl('favicon.svg')}
        alt=""
        width={48}
        height={48}
        className={`${s.mark} shrink-0 rounded-[0.8rem] shadow-[0_8px_30px_-10px_rgba(255,107,74,0.65)]`}
      />
      <span className="flex min-w-0 flex-col leading-none">
        <span className={`font-sans font-bold uppercase tracking-[0.18em] text-cream ${s.title}`}>IG100K</span>
        <span className={`mt-1.5 font-medium uppercase text-mist ${s.subtitle}`}>HOY Extremadura</span>
      </span>
    </>
  )

  if (href === null) {
    return <div className={`inline-flex items-center ${s.gap}`}>{content}</div>
  }

  return (
    <a href={href} aria-label="IG100K HOY, inicio" className={`inline-flex items-center rounded-xl ${s.gap}`}>
      {content}
    </a>
  )
}
