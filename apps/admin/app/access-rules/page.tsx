import type { Metadata } from 'next'
import { AccessRulesView } from 'components/access-rules/access-rules-view'

export const metadata: Metadata = {
	title: 'Access Rules',
	description: 'Allow or block requests to the API by IP address, CIDR block or user agent.',
}

const AccessRulesPage = () => {
	return <AccessRulesView />
}

export default AccessRulesPage
