import type { Role } from './types'

export type RoleOption = {
  value: Role
  label: string
  subtitle: string
  organization: string
  home: string
  email: string
  password: string
}

export const roleOptions: RoleOption[] = [
  {
    value: 'generator',
    label: 'Feedstock Producer',
    subtitle: 'Register ash & bagasse batches',
    organization: 'Raichur Thermal & Sugar Mill',
    home: '/producer',
    email: 'producer@ashhub.in',
    password: 'ASH-PROD-101',
  },
  {
    value: 'operator',
    label: 'Logistics Partner',
    subtitle: 'Manage pickups & two-way routes',
    organization: 'Shakti Fleet BC-04',
    home: '/operator',
    email: 'logistics@ashhub.in',
    password: 'ASH-LOG-202',
  },
  {
    value: 'buyer',
    label: 'Product Buyer',
    subtitle: 'Source verified Grade A, B & C lots',
    organization: 'Deccan Eco-Bricks & Nursery',
    home: '/buyer',
    email: 'buyer@ashhub.in',
    password: 'ASH-BUY-303',
  },
]

export function getRoleOption(role: Role): RoleOption {
  const option = roleOptions.find((item) => item.value === role)
  if (!option) throw new Error(`Unknown Ashhub role: ${role}`)
  return option
}
