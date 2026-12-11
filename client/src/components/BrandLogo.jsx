import { BRAND_LOGO } from '../config/icons'

export default function BrandLogo({
  wrapperClass = 'h-11 w-11 rounded-xl',
  imgClass = 'h-full w-full object-contain',
}) {
  return (
    <span className={`flex shrink-0 items-center justify-center overflow-hidden ${wrapperClass}`}>
      <img
        src={BRAND_LOGO.src}
        alt={BRAND_LOGO.alt}
        className={imgClass}
      />
    </span>
  )
}
