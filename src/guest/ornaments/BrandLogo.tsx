/**
 * The couple's round gold "M & Y · 20.02.27" mark (brand/logo1.jpg, made
 * transparent by scripts/brand-assets.py). Decorative: the names are always
 * written next to it, so it has an empty alt.
 */
export function BrandLogo({
  size,
  className,
  lazy,
}: {
  /** Rendered width/height in CSS px. */
  size: number
  className?: string
  lazy?: boolean
}) {
  return (
    <picture className={className ? `brand-logo ${className}` : 'brand-logo'}>
      <source srcSet="/brand/logo.webp" type="image/webp" />
      <img
        src="/brand/logo.png"
        alt=""
        width={size}
        height={size}
        loading={lazy ? 'lazy' : undefined}
        decoding="async"
        draggable={false}
      />
    </picture>
  )
}
