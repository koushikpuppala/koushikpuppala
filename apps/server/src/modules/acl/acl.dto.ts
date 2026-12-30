import { AclRuleAction, AclRuleType } from '@repo/prisma'
import { ToBoolean } from 'common/decorators/to-boolean.decorator'
import { SortablePaginationDto } from 'common/dto/pagination.dto'
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger'
import {
	ArrayMaxSize,
	IsArray,
	IsBoolean,
	IsEnum,
	IsIn,
	IsInt,
	IsOptional,
	IsString,
	Max,
	MaxLength,
	Min,
	MinLength,
} from 'class-validator'

export class CreateAclRuleDto {
	@ApiProperty({ enum: AclRuleType, example: AclRuleType.CIDR })
	@IsEnum(AclRuleType)
	type!: AclRuleType

	@ApiProperty({
		example: '203.0.113.0/24',
		description: 'An IP address, a CIDR block, or a user agent pattern (`*` is a wildcard).',
	})
	@IsString()
	@MinLength(1)
	@MaxLength(200)
	value!: string

	@ApiProperty({ enum: AclRuleAction, example: AclRuleAction.BLOCK })
	@IsEnum(AclRuleAction)
	action!: AclRuleAction

	@ApiPropertyOptional({ example: '/api/v1/contacts*', nullable: true })
	@IsString()
	@MaxLength(200)
	@IsOptional()
	pathPattern?: string | null

	@ApiPropertyOptional({ example: 0, description: 'Higher wins when rules conflict.' })
	@IsInt()
	@Min(-1000)
	@Max(1000)
	@IsOptional()
	priority?: number

	@ApiPropertyOptional({ type: [String], example: ['198.51.100.7'] })
	@IsArray()
	@ArrayMaxSize(50)
	@IsString({ each: true })
	@IsOptional()
	exceptIps?: string[]

	@ApiPropertyOptional({ example: true })
	@IsBoolean()
	@IsOptional()
	enabled?: boolean

	@ApiPropertyOptional({ example: 'Scraper seen on 2026-12-29', nullable: true })
	@IsString()
	@MaxLength(500)
	@IsOptional()
	note?: string | null
}

export class UpdateAclRuleDto extends PartialType(CreateAclRuleDto) {}

export const ACL_RULE_SORT_FIELDS = [
	'type',
	'value',
	'action',
	'priority',
	'enabled',
	'createdAt',
] as const

export class QueryAclRuleDto extends SortablePaginationDto {
	@ApiPropertyOptional({ enum: [...ACL_RULE_SORT_FIELDS] })
	@IsIn(ACL_RULE_SORT_FIELDS)
	@IsOptional()
	sortBy?: (typeof ACL_RULE_SORT_FIELDS)[number]

	@ApiPropertyOptional()
	@IsString()
	@IsOptional()
	search?: string

	@ApiPropertyOptional({ enum: AclRuleType })
	@IsEnum(AclRuleType)
	@IsOptional()
	type?: AclRuleType

	@ApiPropertyOptional({ enum: AclRuleAction })
	@IsEnum(AclRuleAction)
	@IsOptional()
	action?: AclRuleAction

	@ApiPropertyOptional()
	@ToBoolean()
	@IsBoolean()
	@IsOptional()
	enabled?: boolean
}
