import { Pool } from 'pg'
import postgres from '@prisma/orm-postgres/runtime'
import { contractFromJson } from '@prisma/orm-postgres/static'
import type { Contract } from './prisma/contract'
import contractJson from './prisma/contract.json'

export type { Models } from './prisma/contract'
export { postgres }
export { all, and, not, or } from '@prisma/orm-postgres/orm-client'
export const contract = contractFromJson<Contract>(contractJson)

// A client for scripts and test fixtures that own their connection. The server uses OrmService.
export const openDatabase = (connectionString: string) => {
	const pool = new Pool({ connectionString })
	const client = postgres({ contract, pg: pool })

	return {
		client,
		db: client.orm.public,
		close: async () => {
			await client.close()
			await pool.end()
		},
	}
}

export type OrmClient = ReturnType<typeof openDatabase>['client']
