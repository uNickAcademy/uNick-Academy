import { NextResponse } from 'next/server'
import { VOUCHER_OFFERS, salesWindow, salesEnabled } from '@/lib/vouchers/config'
import { VOUCHER_CAMPAIGN } from '@/lib/vouchers/campaign'
import { noStore } from '@/lib/vouchers/http'
export const dynamic = 'force-dynamic'

export function GET() {
  return NextResponse.json({ offers: VOUCHER_OFFERS, startLabel: VOUCHER_CAMPAIGN.startLabel, endLabel: VOUCHER_CAMPAIGN.endLabel, window: salesWindow(), available: salesEnabled() }, { headers: noStore })
}
