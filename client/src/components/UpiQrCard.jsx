import { Check, Copy, ExternalLink } from 'lucide-react'
import { useMemo, useState } from 'react'

// Deterministic visual matrix pattern seeded by the UPI URI (replaced visually if admin uploads an image QR)
function buildMatrix(seedText, size = 21) {
  let hash = 2166136261
  for (let i = 0; i < seedText.length; i += 1) {
    hash ^= seedText.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }

  const isFinder = (r, c) => {
    const inTopLeft = r < 7 && c < 7
    const inTopRight = r < 7 && c >= size - 7
    const inBottomLeft = r >= size - 7 && c < 7
    if (!inTopLeft && !inTopRight && !inBottomLeft) return null

    const lr = r >= size - 7 ? r - (size - 7) : r
    const lc = c >= size - 7 ? c - (size - 7) : c
    if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true
    if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true
    return false
  }

  const cells = []
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const finder = isFinder(r, c)
      if (finder !== null) {
        if (finder) cells.push({ r, c })
        continue
      }
      hash = Math.imul(hash ^ (r * 31 + c), 16777619)
      if ((hash >>> 0) % 11 < 5) {
        cells.push({ r, c })
      }
    }
  }
  return { size, cells }
}

export default function UpiQrCard({ upiId, merchantName = 'Mauli Mess Nagpur', amount, qrImageUrl = null, bankDetails = null }) {
  const [copied, setCopied] = useState(false)

  const upiLink = useMemo(() => {
    const params = new URLSearchParams({
      pa: upiId,
      pn: merchantName,
      cu: 'INR',
    })
    if (amount && Number(amount) > 0) {
      params.set('am', String(amount))
    }
    return `upi://pay?${params.toString()}`
  }, [upiId, merchantName, amount])

  const matrix = useMemo(() => buildMatrix(upiLink), [upiLink])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(upiId)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="rounded-xl border border-stone-200 bg-white p-5">
      <div className="flex flex-col items-center text-center">
        <span className="text-xs font-semibold uppercase tracking-wider text-brand-700">
          Direct UPI Payment (Zero Gateway Fee)
        </span>
        <p className="mt-1 text-sm font-medium text-stone-900">{merchantName}</p>

        <div className="mt-4 inline-flex items-center justify-center overflow-hidden rounded-xl border border-stone-200 bg-white p-2 shadow-xs">
          {qrImageUrl ? (
            <img
              src={
                qrImageUrl.startsWith('/uploads/')
                  ? `${(import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1').replace(/\/api\/v1\/?$/, '')}${qrImageUrl}`
                  : qrImageUrl
              }
              alt="Mauli Mess UPI QR"
              className="block max-h-72 w-auto max-w-[240px] rounded-lg object-contain"
            />
          ) : (
            <svg
              viewBox={`0 0 ${matrix.size} ${matrix.size}`}
              className="h-44 w-44 rounded bg-white p-2"
              role="img"
              aria-label={`UPI QR for ${upiId}`}
            >
              {matrix.cells.map((cell) => (
                <rect
                  key={`${cell.r}-${cell.c}`}
                  x={cell.c}
                  y={cell.r}
                  width={1}
                  height={1}
                  fill="#1c1917"
                />
              ))}
            </svg>
          )}
        </div>

        {amount > 0 && (
          <p className="mt-3 text-lg font-bold tabular-nums text-stone-900">
            ₹{Number(amount).toLocaleString('en-IN')}
          </p>
        )}

        <div className="mt-2 flex items-center gap-2 rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5">
          <code className="font-mono text-xs text-stone-800">{upiId}</code>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium text-brand-700 hover:bg-brand-50"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>

        <a
          href={upiLink}
          className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-brand-700 hover:underline"
        >
          Open in GPay / PhonePe / Paytm
          <ExternalLink className="h-3.5 w-3.5" />
        </a>

        {bankDetails?.bankAccountNumber && (
          <div className="mt-4 w-full rounded-lg border border-stone-200 bg-[#faf8f4] p-3 text-left text-xs">
            <div className="font-semibold text-stone-800">Direct Bank Transfer (NEFT / IMPS)</div>
            <div className="mt-1 space-y-0.5 text-stone-600">
              {bankDetails.bankAccountHolder && (
                <div>
                  <span className="text-stone-400">A/C Name:</span>{' '}
                  <span className="font-medium text-stone-800">{bankDetails.bankAccountHolder}</span>
                </div>
              )}
              {bankDetails.bankName && (
                <div>
                  <span className="text-stone-400">Bank:</span>{' '}
                  <span className="font-medium text-stone-800">
                    {bankDetails.bankName}
                    {bankDetails.bankBranch ? ` (${bankDetails.bankBranch})` : ''}
                  </span>
                </div>
              )}
              <div>
                <span className="text-stone-400">A/C No:</span>{' '}
                <code className="font-mono font-semibold text-stone-900">{bankDetails.bankAccountNumber}</code>
              </div>
              {bankDetails.bankIfsc && (
                <div>
                  <span className="text-stone-400">IFSC:</span>{' '}
                  <code className="font-mono font-semibold text-stone-900">{bankDetails.bankIfsc}</code>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
