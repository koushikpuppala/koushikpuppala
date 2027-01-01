import { ValidationPipe } from '@nestjs/common'
import { describe, expect, it } from 'vitest'
import { UpdateAboutDto } from 'modules/about/about.dto'
import { UpdateResumeDto } from 'modules/resume/resume.dto'

// The same options as bootstrap.ts: implicit conversion used to turn every object in a list into an array,
// which JSON.stringify then wrote as [].
const pipe = new ValidationPipe({
	transform: true,
	whitelist: true,
	forbidNonWhitelisted: true,
	transformOptions: { enableImplicitConversion: true },
})

const through = async <T extends object>(body: object, metatype: new () => T) =>
	JSON.parse(JSON.stringify(await pipe.transform(body, { type: 'body', metatype })))

describe('lists of objects in the about and resume DTOs', () => {
	it('keeps the objects in about stats, pillars and values', async () => {
		const body = {
			stats: [{ label: 'EXPERIENCE', value: '3+', detail: 'Years' }],
			pillars: [{ index: '01', title: 'Clean Boundaries', description: 'Strict modules' }],
			values: [{ title: 'Simplicity', description: 'Transparent architecture' }],
		}

		expect(await through(body, UpdateAboutDto)).toEqual(body)
	})

	it('still accepts about values written as plain strings', async () => {
		expect(await through({ values: ['Simplicity', 'Clarity'] }, UpdateAboutDto)).toEqual({
			values: ['Simplicity', 'Clarity'],
		})
	})

	it('keeps the objects in resume highlights and stats', async () => {
		const body = {
			highlights: [{ number: '01', title: 'PRODUCTION ENGINEERING', description: 'Shipped' }],
			stats: [{ label: 'FORMAT', value: 'PDF 1.4' }],
		}

		expect(await through(body, UpdateResumeDto)).toEqual(body)
	})
})
