import { Global, Module } from '@nestjs/common'

import { ConfigModule } from 'config/config.module'
import { OrmService } from './orm.service'
import { DatabaseService } from './database.service'

@Global()
@Module({
	imports: [ConfigModule],
	providers: [DatabaseService, OrmService],
	exports: [DatabaseService, OrmService],
})
export class DatabaseModule {}
