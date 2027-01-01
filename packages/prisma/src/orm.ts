import postgres from '@prisma/orm-postgres/runtime'
import { contractFromJson } from '@prisma/orm-postgres/static'
import type { Contract } from './prisma/contract'
import contractJson from './prisma/contract.json'

export type { Models } from './prisma/contract'
export { postgres }
export { all, and, not, or } from '@prisma/orm-postgres/orm-client'
export const contract = contractFromJson<Contract>(contractJson)
