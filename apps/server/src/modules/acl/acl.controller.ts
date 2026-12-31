import {
	Body,
	Controller,
	Delete,
	Get,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Query,
} from '@nestjs/common'
import type { AclRequest } from 'types/server'

import { UserRole } from '@repo/prisma'
import { ApiTags } from '@nestjs/swagger'
import { AclService } from './acl.service'
import { AclCaller } from './acl-caller.decorator'
import { Actor } from 'common/decorators/actor.decorator'
import { Roles } from 'common/decorators/roles.decorator'
import { ApiEndpoint } from 'common/decorators/swagger.decorator'
import { CreateAclRuleDto, QueryAclRuleDto, UpdateAclRuleDto } from './acl.dto'

@ApiTags('ACL')
@Roles(UserRole.ADMIN)
@Controller('acl-rules')
export class AclController {
	constructor(private readonly aclService: AclService) {}

	@Get()
	@ApiEndpoint({
		summary: 'List ACL rules (Admin)',
		method: 'GET',
		isPaginated: true,
		endpoint: 'GET /api/v1/acl-rules',
	})
	async findAll(@Query() query: QueryAclRuleDto) {
		return this.aclService.findAll(query)
	}

	@Get(':id')
	@ApiEndpoint({
		summary: 'Get an ACL rule by ID (Admin)',
		method: 'GET',
		endpoint: 'GET /api/v1/acl-rules/:id',
	})
	async findOne(@Param('id', ParseUUIDPipe) id: string) {
		return this.aclService.findOne(id)
	}

	@Post()
	@ApiEndpoint({
		summary: 'Create an ACL rule (Admin)',
		method: 'POST',
		endpoint: 'POST /api/v1/acl-rules',
	})
	async create(
		@Body() dto: CreateAclRuleDto,
		@Actor() actor: string,
		@AclCaller() caller: AclRequest,
	) {
		return this.aclService.create(dto, actor, caller)
	}

	@Patch(':id')
	@ApiEndpoint({
		summary: 'Update an ACL rule (Admin)',
		method: 'PATCH',
		endpoint: 'PATCH /api/v1/acl-rules/:id',
	})
	async update(
		@Param('id', ParseUUIDPipe) id: string,
		@Body() dto: UpdateAclRuleDto,
		@Actor() actor: string,
		@AclCaller() caller: AclRequest,
	) {
		return this.aclService.update(id, dto, actor, caller)
	}

	@Delete(':id')
	@ApiEndpoint({
		summary: 'Delete an ACL rule (Admin)',
		method: 'DELETE',
		endpoint: 'DELETE /api/v1/acl-rules/:id',
	})
	async remove(
		@Param('id', ParseUUIDPipe) id: string,
		@Actor() actor: string,
		@AclCaller() caller: AclRequest,
	) {
		return this.aclService.remove(id, actor, caller)
	}
}
