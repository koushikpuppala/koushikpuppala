import { statSync } from 'node:fs'
import { resolve } from 'node:path'
import type { OrmClient } from '../orm'
import { and, not, or } from '../orm'
import { MediaType, MetadataType } from '../enums'
import {
	about,
	DEFAULT_OG_IMAGE,
	educations,
	experiences,
	home,
	metadataPages,
	projects,
	published,
	services,
	SITE_DOMAIN,
	skills,
	socials,
} from './content'

type Tx = OrmClient['orm']['public']

export const createSeed = (bucket: string, clientUrl: string) => {
	const upsertPublicFile = async (tx: Tx, path: string, type: MediaType, mimeType: string) => {
		const storageKey = `public/${path}`
		const fileName = path.split('/').pop() ?? path
		const data = {
			type,
			fileName,
			originalName: fileName,
			size: statSync(resolve(process.cwd(), '../../apps/client/public', path)).size,
			mimeType,
			extension: fileName.split('.').pop() ?? '',
			bucket,
			folder: 'public',
			url: `${clientUrl}/${path}`,
			altText: fileName,
		}

		return tx.Media.upsert({
			create: { storageKey, ...data },
			update: data,
			conflictOn: ['storageKey'],
		})
	}

	const upsertSingleton = async <T extends { id: string }>(
		find: () => Promise<T | null>,
		update: (id: string) => Promise<unknown>,
		create: () => Promise<unknown>,
	) => {
		const existing = await find()

		return existing ? update(existing.id) : create()
	}

	return async (tx: Tx) => {
		const prune = { deletedAt: new Date(), isPublished: false, publishedAt: null }

		console.log('  → Home')
		await upsertSingleton(
			() =>
				tx.Home.where({ deletedAt: null })
					.orderBy(r => r.createdAt.asc())
					.first(),
			id => tx.Home.where({ id }).updateFirst({ ...home, ...published() }),
			() => tx.Home.create({ ...home, ...published() }),
		)

		console.log('  → About')
		await upsertSingleton(
			() =>
				tx.About.where({ deletedAt: null })
					.orderBy(r => r.createdAt.asc())
					.first(),
			id => tx.About.where({ id }).updateFirst({ ...about, ...published() }),
			() => tx.About.create({ ...about, ...published() }),
		)

		console.log('  → Experience')
		for (const exp of experiences) {
			const data = { ...exp, ...published() }
			const existing = await tx.Experience.where({
				organization: exp.organization,
				title: exp.title,
				deletedAt: null,
			}).first()
			await (existing
				? tx.Experience.where({ id: existing.id }).updateFirst(data)
				: tx.Experience.create(data))
		}
		await tx.Experience.where({ deletedAt: null })
			.where(e =>
				not(
					or(...experiences.map(x => and(e.organization.eq(x.organization), e.title.eq(x.title)))),
				),
			)
			.updateAll(prune)

		console.log('  → Education')
		for (const edu of educations) {
			const data = { ...edu, ...published() }
			const existing = await tx.Education.where({
				university: edu.university,
				degree: edu.degree,
				deletedAt: null,
			}).first()
			await (existing
				? tx.Education.where({ id: existing.id }).updateFirst(data)
				: tx.Education.create(data))
		}
		await tx.Education.where({ deletedAt: null })
			.where(e =>
				not(or(...educations.map(x => and(e.university.eq(x.university), e.degree.eq(x.degree))))),
			)
			.updateAll(prune)

		console.log('  → Skills')
		for (const skill of skills) {
			const data = { ...skill, ...published() }
			const existing = await tx.Skill.where({
				name: skill.name,
				category: skill.category,
				deletedAt: null,
			}).first()
			await (existing
				? tx.Skill.where({ id: existing.id }).updateFirst(data)
				: tx.Skill.create(data))
		}

		console.log('  → Services')
		for (const item of services) {
			const data = { ...item, ...published() }
			const existing = await tx.Service.where({ title: item.title, deletedAt: null }).first()
			await (existing
				? tx.Service.where({ id: existing.id }).updateFirst(data)
				: tx.Service.create(data))
		}
		await tx.Service.where({ deletedAt: null })
			.where(r => r.title.notIn(services.map(({ title }) => title)))
			.updateAll(prune)

		console.log('  → Projects')
		for (const { image, ...item } of projects) {
			const media = image ? await upsertPublicFile(tx, image, MediaType.IMAGE, 'image/webp') : null
			const data = {
				...item,
				thumbnailId: media?.id ?? null,
				heroImageId: media?.id ?? null,
				deletedAt: null,
				...published(),
			}
			await tx.Project.upsert({ create: data, update: data, conflictOn: ['slug'] })
		}
		await tx.Project.where({ deletedAt: null })
			.where(r => r.slug.notIn(projects.map(({ slug }) => slug)))
			.updateAll(prune)

		console.log('  → Socials')
		for (const social of socials) {
			const data = { ...social, isVisible: true, deletedAt: null }
			await tx.Social.upsert({ create: data, update: data, conflictOn: ['platform'] })
		}
		await tx.Social.where({ deletedAt: null })
			.where(r => r.platform.notIn(socials.map(({ platform }) => platform)))
			.updateAll({ deletedAt: new Date(), isVisible: false })

		console.log('  → SEO metadata')
		for (const page of metadataPages) {
			const data = {
				type: MetadataType.PAGE,
				title: page.title,
				description: page.description,
				canonicalUrl: `${SITE_DOMAIN}${page.path}`,
				ogImage: DEFAULT_OG_IMAGE,
				robots: 'index,follow',
				keywords: page.keywords,
				value: { title: page.title, description: page.description },
				...published(),
			}
			await tx.Metadata.upsert({
				create: { key: page.key, ...data },
				update: data,
				conflictOn: ['key'],
			})
		}
	}
}
