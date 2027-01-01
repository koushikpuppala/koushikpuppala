import type { OnModuleDestroy, OnModuleInit } from '@nestjs/common'

import { Pool } from 'pg'
import { Injectable } from '@nestjs/common'
import { contract, postgres } from '@repo/prisma'
import { Configuration } from 'config/configuration'

const createClient = (pool: Pool) => postgres({ contract, pg: pool })

// The Prisma 8 client. It runs next to DatabaseService until every service is converted, so it
// opens its own pool.
@Injectable()
export class OrmService implements OnModuleInit, OnModuleDestroy {
	private readonly pool: Pool

	readonly db: ReturnType<typeof createClient>

	constructor(config: Configuration) {
		this.pool = new Pool(config.database)
		this.db = createClient(this.pool)
	}

	async onModuleInit() {
		await this.db.connect()
	}

	async onModuleDestroy() {
		await this.db.close()
		await this.pool.end()
	}
}
