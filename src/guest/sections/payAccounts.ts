import type { PayProvider, Settings } from '../types'

/** The couple's configured Mobile Money accounts (number, network, holder). */
export type PayWay = { key: string; provider: PayProvider | null; number: string; holder: string }


export function payWays(s: Settings): PayWay[] {
  return [
    { provider: s.pay_provider_1, number: s.pay_number_1 },
    { provider: s.pay_provider_2, number: s.pay_number_2 },
  ]
    .filter((w): w is { provider: PayProvider | null; number: string } => !!w.number)
    .map((w) => ({ key: w.number, provider: w.provider, number: w.number, holder: s.pay_holder }))
}
