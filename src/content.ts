import type { Grade, GradeProfile, Material } from './types'

export const gradeSpecs: Record<Grade, {
  label: string
  feedstock: string
  products: string[]
  performance: string
}> = {
  A: {
    label: 'Structural / construction',
    feedstock: 'High-silica, low-carbon, well-oxidized ash (70%–80%) + bagasse fiber (2%–5%) + lime/gypsum.',
    products: ['Eco-Bricks', 'Pavers'],
    performance: 'Ambient-cured, no kiln firing. Fiber prevents tensile cracking; blocks are ~20% lighter.',
  },
  B: {
    label: 'Agro-composite / remediation',
    feedstock: 'Moderate-carbon, low-salinity ash (10%–25%) + bagasse + soil/press-mud compost.',
    products: ['Biodegradable Pots', 'Pond Blankets'],
    performance: 'Water retention, aeration and slow mineral release. Vegetative caps reduce dust and erosion.',
  },
  C: {
    label: 'Filtration / sorption',
    feedstock: 'Partially combusted, high-surface-area carbon-rich ash + activated bagasse bio-char.',
    products: ['Filtration Cartridges', 'Dehydration Pods'],
    performance: 'Porous media for dye/heavy-metal adsorption and regenerable moisture absorption.',
  },
}

export const moduleSpecs = [
  {
    gap: 'Spatial visibility',
    module: 'Corridor and dual-waste heatmap engine',
    coverage: 'Plant-to-mill distances, ash zones and village bagasse clusters.',
  },
  {
    gap: 'Chain of custody',
    module: 'Source-to-sink digital batch passport',
    coverage: 'Feedstock Producer, combustion, moisture/carbon, weight, GPS, hub and destination.',
  },
  {
    gap: 'Quality variability',
    module: 'AI mix-design and Grade A/B/C router',
    coverage: 'Lab inputs, qualitative grading and dynamic fiber/binder dosages.',
  },
  {
    gap: 'Empty hauls and open burning',
    module: 'Bio-Cart route optimizer and pickup alert',
    coverage: 'Village bagasse collection with outbound product deliveries.',
  },
  {
    gap: 'Pond dust and monsoon leaks',
    module: 'Pond digital twin and risk alerts',
    coverage: 'Fill level, piezometers, weather and Grade B slope capping.',
  },
  {
    gap: 'Toxicity and trust',
    module: 'Safe-dose guardrail and Panchayat portal',
    coverage: 'Heavy-metal/salinity caps, public map and grievance tracking.',
  },
  {
    gap: 'Audit and ESG reporting',
    module: 'SPCB/CPCB and circular credit compliance',
    coverage: 'Fly Ash Utilization and EPR diversion records and payouts.',
  },
] as const

export const classifyGrade = (material: Material, profile: GradeProfile): Grade | null => {
  if (material === 'bagasse') return profile.bagasseRoute ?? null
  if (profile.carbon === 'low' && profile.silica === 'high' && profile.ashCharacter === 'oxidized') return 'A'
  if (profile.carbon === 'moderate' && profile.salinity === 'low') return 'B'
  if (profile.carbon === 'high' && profile.ashCharacter === 'partially-combusted') return 'C'
  return null
}
