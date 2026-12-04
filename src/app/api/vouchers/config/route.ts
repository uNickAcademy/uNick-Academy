import { NextResponse } from 'next/server'
import { VOUCHER_OFFERS, salesWindow, salesEnabled } from '@/lib/vouchers/config'
import { VOUCHER_CAMPAIGN } from '@/lib/vouchers/campaign'
import { paymentReadiness } from '@/lib/vouchers/payment-readiness'
import { noStore } from '@/lib/vouchers/http'
export const dynamic = 'force-dynamic'
export const maxDuration = 15

export async function GET() {
  const payment = await paymentReadiness()
  return NextResponse.json({ offers: VOUCHER_OFFERS, startLabel: VOUCHER_CAMPAIGN.startLabel, endLabel: VOUCHER_CAMPAIGN.endLabel, window: salesWindow(), available: salesEnabled() && payment.ready, paymentReady: payment.ready, methods: payment.methods }, { headers: noStore })
}
