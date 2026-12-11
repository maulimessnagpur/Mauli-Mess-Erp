import BrandLogo from './BrandLogo'

export default function LoadingScreen({
  title = 'Mauli Mess, Nagpur',
  subtitle = 'Preparing your pure-veg tiffin portal…',
  fullScreen = true,
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center bg-[#faf8f4] px-4 text-center ${
        fullScreen ? 'min-h-screen w-full' : 'min-h-[340px] w-full rounded-2xl border border-[#e7e2da] py-12'
      }`}
    >
      <div className="relative flex items-center justify-center">
        <div className="absolute h-20 w-20 animate-ping rounded-2xl bg-brand-500/15" />
        <div className="relative rounded-2xl border border-[#e7e2da] bg-white p-2.5 shadow-sm">
          <BrandLogo wrapperClass="h-12 w-12 rounded-xl" />
        </div>
      </div>

      <h2 className="mt-5 text-base font-bold tracking-tight text-stone-900">{title}</h2>
      <p className="mt-1 max-w-xs text-xs text-stone-500">{subtitle}</p>

      <div className="mt-5 flex items-center gap-1.5">
        <span className="h-2 w-2 animate-bounce rounded-full bg-brand-600 [animation-delay:-0.3s]" />
        <span className="h-2 w-2 animate-bounce rounded-full bg-brand-600 [animation-delay:-0.15s]" />
        <span className="h-2 w-2 animate-bounce rounded-full bg-brand-600" />
      </div>
    </div>
  )
}
