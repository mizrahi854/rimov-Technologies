type Props = {
  base: string // path without extension, e.g. /media/work/malachim-1
  alt: string
  width: number
  height: number
  className?: string
  eager?: boolean
  sizes?: string
  small?: boolean // also offer a -sm variant for srcset
}

export function Picture({ base, alt, width, height, className, eager, sizes, small }: Props) {
  const set = (ext: string) => (small ? `${base}-sm.${ext} 720w, ${base}.${ext} 1440w` : `${base}.${ext}`)
  return (
    <picture className={className}>
      <source type="image/avif" srcSet={set('avif')} sizes={small ? sizes : undefined} />
      <img
        src={`${base}.webp`}
        srcSet={small ? set('webp') : undefined}
        sizes={small ? sizes : undefined}
        alt={alt}
        width={width}
        height={height}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={eager ? 'high' : undefined}
      />
    </picture>
  )
}
