import type { ChildrenProps } from 'types/components'
import type { Metadata, Viewport } from 'next'
import { headers } from 'next/headers'
import { Plus_Jakarta_Sans } from 'next/font/google'
import 'styles/globals.css'
import { ThemeProvider } from 'lib/theme'
import { AuthProvider } from 'lib/auth'
import { ToastProvider } from 'lib/toast'
import { AdminShell } from 'components/shell/admin-shell'
import { classNames } from 'utils/classNames'
import { KeyboardFocus } from 'ui/keyboard-focus'

const plusJakartaSans = Plus_Jakarta_Sans({
	variable: '--font-jakarta',
	display: 'swap',
	subsets: ['latin'],
})

export const viewport: Viewport = {
	themeColor: '#090a0c',
	colorScheme: 'dark light',
	width: 'device-width',
	initialScale: 1,
}

export const metadata: Metadata = {
	title: {
		default: 'Folio Desk | Koushik Puppala | Admin',
		template: '%s | Koushik Puppala | Admin',
	},
	description: 'Folio Desk, the private studio for managing koushikpuppala.com',
	robots: {
		index: false,
		follow: false,
		noarchive: true,
		nosnippet: true,
	},
}

// The content security policy needs a fresh nonce on every page, so the studio renders per request
// instead of from a prerendered shell.
export const instant = false

const RootLayout = async ({ children }: Readonly<ChildrenProps>) => {
	const nonce = (await headers()).get('x-nonce') ?? undefined

	return (
		<html lang='en' className='dark glass' suppressHydrationWarning>
			<head>
				<script
					nonce={nonce}
					dangerouslySetInnerHTML={{
						__html: `(()=>{try{var t=localStorage.getItem("kp.admin.theme");var d=t?t==="dark":true;document.documentElement.classList.toggle("dark",d);document.documentElement.classList.toggle("glass",localStorage.getItem("kp.admin.glass")!=="off");}catch(e){}})();`,
					}}
				/>
			</head>
			<body
				suppressHydrationWarning
				className={classNames(
					plusJakartaSans.variable,
					'bg-background text-foreground selection:bg-signal min-h-screen font-sans antialiased selection:text-white',
				)}>
				<KeyboardFocus />
				<ThemeProvider>
					<AuthProvider>
						<ToastProvider>
							<AdminShell>{children}</AdminShell>
						</ToastProvider>
					</AuthProvider>
				</ThemeProvider>
			</body>
		</html>
	)
}

export default RootLayout
