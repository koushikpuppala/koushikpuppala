import { Global, Module } from '@nestjs/common'

import { ConfigModule } from 'config/config.module'
import { OrmService } from './orm.service'

@Global()
@Module({
	imports: [ConfigModule],
	providers: [OrmService],
	exports: [OrmService],
})
export class DatabaseModule {}
