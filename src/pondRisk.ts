import type { Pond } from './types'

export type RatedPondRisk = Exclude<Pond['risk'], 'unrated'>

export function pondRiskFor(fillPercent: number): RatedPondRisk {
  if (fillPercent > 80) return 'high'
  if (fillPercent >= 65) return 'moderate'
  return 'normal'
}
