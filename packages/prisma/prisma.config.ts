import 'dotenv/config'
import { definePrismaConfig } from 'prisma/config'
import { defineConfig, postgres17, postgresDriver, prisma7Schema } from '@prisma/orm-postgres/config'

// The capability list names the oldest PostgreSQL version run in any environment.
export default definePrismaConfig({
	orm: defineConfig({
		contract: prisma7Schema('prisma', {
			requiredCapabilities: [...postgres17, ...postgresDriver],
		}),
		output: 'src/prisma',
		db: { connection: process.env.DATABASE_URL },
	}),
})
