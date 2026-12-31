import { Module } from '@nestjs/common'
import { AclService } from './acl.service'
import { AclController } from './acl.controller'
import { AuditLogModule } from 'modules/audit-log/audit-log.module'

@Module({
	imports: [AuditLogModule],
	controllers: [AclController],
	providers: [AclService],
	exports: [AclService],
})
export class AclModule {}
