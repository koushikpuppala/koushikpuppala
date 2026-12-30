import userEvent from '@testing-library/user-event'
import { render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ExperienceFormDialog } from 'components/experience/experience-form-dialog'
import { EducationFormDialog } from 'components/education/education-form-dialog'
import { ServiceFormDialog } from 'components/services/service-form-dialog'
import { SocialFormDialog } from 'components/socials/social-form-dialog'

vi.mock('lib/firebase', () => ({ getIdToken: async () => 'id-token-1' }))

const type = async (label: string | RegExp, text: string) => {
	await userEvent.click(screen.getByLabelText(label))
	await userEvent.paste(text)
}

const addItems = async (placeholder: string, ...items: string[]) => {
	for (const item of items) {
		await type(placeholder, item)
		await userEvent.keyboard('{Enter}')
	}
}

const pick = async (label: string | RegExp, option: string | RegExp) => {
	await userEvent.click(screen.getByRole('button', { name: label }))
	await userEvent.click(await screen.findByRole('option', { name: option }))
}

const pickDay = async (label: string | RegExp, day: number) => {
	await userEvent.click(screen.getByRole('button', { name: label }))
	const button = screen
		.getAllByRole('button')
		.find(b => b.classList.contains('rdrDay') && !b.classList.contains('rdrDayPassive') && b.textContent === String(day))
	await userEvent.click(button as HTMLElement)
}

const save = (label: string) => userEvent.click(screen.getByRole('button', { name: label }))

const setup = () => ({ onSave: vi.fn(async (_payload: unknown) => undefined), onOpenChange: vi.fn() })

describe('ExperienceFormDialog', () => {
	it('creates a past role with dates, lists and type', async () => {
		const { onSave } = setup()
		render(<ExperienceFormDialog open onOpenChange={vi.fn()} experience={null} onSave={onSave} />)

		await type('Organization', 'Analytical Co')
		await type('Role Title', 'Engineer')
		await type('Location', 'Remote')
		await pick(/employment type/i, /intern/i)
		await pickDay(/start date/i, 3)
		await pickDay(/end date/i, 20)
		await type('Organization Website URL', 'https://analytical.example.com')
		await userEvent.click(screen.getByLabelText('Feature on portfolio'))
		await pick(/^status/i, /^PUBLISHED/)
		await addItems('Add role responsibility bullet…', 'Built the API')
		await addItems('Add measurable impact bullet…', 'Cut latency')
		await addItems('Add technology (e.g. Next.js, PostgreSQL)…', 'NestJS')
		await save('Save Experience')

		await waitFor(() => expect(onSave).toHaveBeenCalled())
		expect(onSave.mock.calls[0]?.[0]).toMatchObject({
			organization: 'Analytical Co',
			title: 'Engineer',
			location: 'Remote',
			employmentType: 'INTERN',
			website: 'https://analytical.example.com',
			isCurrent: false,
			featured: true,
			description: ['Built the API'],
			achievements: ['Cut latency'],
			technologies: ['NestJS'],
			isPublished: true,
			startDate: expect.stringMatching(/-03$/),
			endDate: expect.stringMatching(/-20$/),
		})
	})

	it('drops the end date for a current role', async () => {
		const { onSave } = setup()
		render(
			<ExperienceFormDialog
				open
				onOpenChange={vi.fn()}
				onSave={onSave}
				experience={{ id: 'e1', title: 'Engineer', organization: 'Co', startDate: '2024-01-01', endDate: '2025-01-01', isCurrent: false } as never}
			/>,
		)

		await userEvent.click(screen.getByLabelText('Currently working here'))
		expect(screen.getByRole('button', { name: /end date/i })).toBeDisabled()
		await save('Save Experience')

		await waitFor(() => expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ isCurrent: true, endDate: null })))
	})
})

describe('EducationFormDialog', () => {
	it('creates a degree with dates and lists', async () => {
		const { onSave } = setup()
		render(<EducationFormDialog open onOpenChange={vi.fn()} education={null} onSave={onSave} />)

		await type('University / Institution Name', 'University of London')
		await type('Degree', 'B.Tech')
		await type('Major / Field of Study', 'Computer Science')
		await type('Location', 'London')
		await type('Website URL', 'https://london.example.edu')
		await pickDay(/start date/i, 2)
		await pickDay(/graduation/i, 25)
		await pick(/^status/i, /^PUBLISHED/)
		await addItems('Add coursework bullet…', 'Algorithms')
		await addItems('Add academic honor or leadership milestone…', 'Dean list')
		await save('Save Education')

		await waitFor(() => expect(onSave).toHaveBeenCalled())
		expect(onSave.mock.calls[0]?.[0]).toMatchObject({
			university: 'University of London',
			degree: 'B.Tech',
			fieldOfStudy: 'Computer Science',
			location: 'London',
			website: 'https://london.example.edu',
			description: ['Algorithms'],
			achievements: ['Dean list'],
			isPublished: true,
		})
	})
})

describe('ServiceFormDialog', () => {
	it('creates a service with its features', async () => {
		const { onSave } = setup()
		render(<ServiceFormDialog open onOpenChange={vi.fn()} service={null} onSave={onSave} />)

		await type('Service Title', 'Frontend')
		await type('Description', 'Interfaces.')
		await addItems('Add feature highlight…', 'React', 'Next.js')
		await pick(/^status/i, /^PUBLISHED/)
		await save('Save Service')

		await waitFor(() =>
			expect(onSave).toHaveBeenCalledWith(
				expect.objectContaining({ title: 'Frontend', description: 'Interfaces.', features: ['React', 'Next.js'], isPublished: true }),
			),
		)
	})
})

describe('SocialFormDialog', () => {
	it('creates a visible channel with a platform and handle', async () => {
		const { onSave } = setup()
		render(<SocialFormDialog open onOpenChange={vi.fn()} social={null} onSave={onSave} />)

		await pick(/platform/i, /linkedin/i)
		await userEvent.clear(screen.getByLabelText('Display Label'))
		await type('Display Label', 'LinkedIn')
		await type('Profile URL', 'https://linkedin.com/in/ada')
		await type(/handle/i, 'ada')
		await pick(/^status/i, /^PUBLISHED/)
		await save('Save Social Link')

		await waitFor(() =>
			expect(onSave).toHaveBeenCalledWith({
				platform: 'LINKEDIN',
				label: 'LinkedIn',
				url: 'https://linkedin.com/in/ada',
				handle: 'ada',
				isVisible: true,
			}),
		)
	})
})
