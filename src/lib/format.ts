const oneDecimal = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 })
const twoDecimals = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })
const whole = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })

export const formatNumber = (value: number): string => whole.format(value)
/** Body weight, to one decimal place. */
export const formatKg = (kg: number): string => `${oneDecimal.format(kg)} kg`
/** Weight on the bar: small plates need two decimals. */
export const formatLoad = (kg: number): string => `${twoDecimals.format(kg)} kg`
export const formatSigned = (value: number): string => `${value > 0 ? '+' : value < 0 ? '−' : ''}${oneDecimal.format(Math.abs(value))}`
export const formatRupees = (amount: number): string => `₹${whole.format(amount)}`
export const formatLitres = (ml: number): string => `${twoDecimals.format(ml / 1000)} L`

export const plural = (count: number, one: string, many = `${one}s`): string => `${formatNumber(count)} ${count === 1 ? one : many}`

/** Reads what someone typed into a number field. Accepts a comma as the decimal sign. */
export function parseNumber(text: string): number | null {
  const cleaned = text.trim().replace(',', '.')
  if (!/^\d*\.?\d*$/.test(cleaned) || !/\d/.test(cleaned)) return null
  return Number(cleaned)
}

export const newId = (): string => globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
