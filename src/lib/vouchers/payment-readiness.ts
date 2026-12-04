import { configurationReady } from './config'
import { payuToken } from './payu'

export interface PaymentReadiness {
  ready: boolean
  methods: ('blik' | 'card' | 'transfer')[]
}

const unavailable: PaymentReadiness = { ready: false, methods: [] }
let cached: { expiresAt: number; value: PaymentReadiness } | undefined
let pending: Promise<PaymentReadiness> | undefined

/** Public capabilities only: never return provider credentials, tokens or account data. */
async function probe(): Promise<PaymentReadiness> {
  if (!configurationReady()) return unavailable
  try {
    const origin = process.env.PAYU_ENVIRONMENT === 'sandbox' ? 'https://secure.snd.payu.com' : 'https://secure.payu.com'
    const response = await fetch(`${origin}/api/v2_1/paymethods`, {
      headers: { Authorization: `Bearer ${await payuToken(5000)}`, 'Cache-Control': 'no-cache' },
      cache: 'no-store', signal: AbortSignal.timeout(5000),
    })
    if (!response.ok) return unavailable
    const data = await response.json()
    if (!Array.isArray(data.payByLinks)) return unavailable
    const enabled = data.payByLinks.filter((method: { status?: string; value?: string }) => method.status === 'ENABLED' && typeof method.value === 'string')
    const methods: PaymentReadiness['methods'] = []
    if (enabled.some((method: { value: string }) => method.value === 'blik')) methods.push('blik')
    if (enabled.some((method: { value: string }) => method.value === 'c')) methods.push('card')
    if (enabled.some((method: { value: string }) => !['blik', 'c', 'jp', 'ap'].includes(method.value))) methods.push('transfer')
    return { ready: enabled.length > 0, methods }
  } catch { return unavailable }
}

/** Coalesce visitors' checks; retry failed provider checks after a short interval. */
export async function paymentReadiness(): Promise<PaymentReadiness> {
  if (cached && cached.expiresAt > Date.now()) return cached.value
  if (!pending) pending = probe().then(value => {
    cached = { value, expiresAt: Date.now() + (value.ready ? 60000 : 15000) }
    return value
  }).finally(() => { pending = undefined })
  return pending
}
