import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

export function QrCode({
  value,
  size = 440,
  className = '',
}: {
  value: string
  size?: number
  className?: string
}) {
  const [source, setSource] = useState('')

  useEffect(() => {
    let active = true
    void QRCode.toDataURL(value, {
      errorCorrectionLevel: 'M',
      margin: 1,
      width: size,
      color: { dark: '#08080d', light: '#f7f2e8' },
    })
      .then((url) => {
        if (active) setSource(url)
      })
      .catch(() => {
        if (active) setSource('')
      })
    return () => {
      active = false
    }
  }, [size, value])

  if (!source) {
    return <div className={`rounded-xl bg-cream/90 ${className}`} aria-hidden="true" />
  }

  return (
    <img
      src={source}
      alt={`Código QR para seguir a @hoy_extremadura en Instagram`}
      className={`rounded-xl ${className}`}
      width={size}
      height={size}
    />
  )
}
