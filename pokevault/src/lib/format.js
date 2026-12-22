export function money(value) {
  const n = Number(value) || 0
  return n.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

// ROI comes from the API as a fraction (0.35 => +35%).
export function percent(fraction, { sign = true } = {}) {
  const n = (Number(fraction) || 0) * 100
  const s = sign && n > 0 ? '+' : ''
  return `${s}${n.toFixed(1)}%`
}

export function dateShort(iso) {
  if (!iso) return ''
  // "2026-12-15" on its own gets read as midnight UTC, which is still the day
  // before in the US. Adding a time makes the browser read it as local time.
  const date = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso)
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}
