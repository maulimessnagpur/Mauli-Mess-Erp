export default function PureVegBadge({ label = '100% Pure Veg', className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 ${className}`}
    >
      <span
        className="flex h-3.5 w-3.5 items-center justify-center rounded-[3px] border border-emerald-700 bg-white"
        aria-hidden="true"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-700" />
      </span>
      <span>{label}</span>
    </span>
  )
}
