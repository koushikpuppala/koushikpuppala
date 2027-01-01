'use client'

import type { AuthNotice, SignInMethod } from 'types/auth'
import { useEffect, useRef, useState, type ChangeEvent, type SubmitEvent } from 'react'
import Image from 'next/image'
import { useSearchParams } from 'next/navigation'
import { Eye, EyeOff, RefreshCw } from 'components/icons'
import { Button } from 'ui/button'
import { Input } from 'ui/input'
import { Label } from 'ui/label'
import { LogoMark } from 'ui/logo'
import { classNames } from 'utils/classNames'
import { useAuth } from 'lib/auth'
import { WRONG_CREDENTIALS_TITLE } from 'lib/auth-notice'
import { destinationFrom } from 'lib/destination'
import { BrandPanel } from 'components/auth/brand-panel'
import { AuthNoticeBanner } from 'components/auth/auth-notice-banner'
import { FieldMessage } from 'components/auth/field-message'
import googleMark from 'assets/google-mark.svg'

const EMAIL_MESSAGE = 'Enter a valid email address.'
const PASSWORD_MESSAGE = 'Enter your password.'

const FIELD_CLASSES = 'rounded-md text-body'

export const LoginView = () => {
	const { login, loginWithGoogle, recheck, loading, notice: contextNotice } = useAuth()
	const [email, setEmail] = useState('')
	const [password, setPassword] = useState('')
	const [showPassword, setShowPassword] = useState(false)
	const [emailInvalid, setEmailInvalid] = useState(false)
	const [passwordInvalid, setPasswordInvalid] = useState(false)
	const [attemptNotice, setAttemptNotice] = useState<AuthNotice | null>(null)
	const [submitting, setSubmitting] = useState<SignInMethod | 'check' | null>(null)
	const lastMethod = useRef<SignInMethod | null>(null)
	const emailRef = useRef<HTMLInputElement>(null)
	const passwordRef = useRef<HTMLInputElement>(null)
	const submitRef = useRef<HTMLButtonElement>(null)
	const googleRef = useRef<HTMLButtonElement>(null)
	const focusAfter = useRef<HTMLElement | null>(null)

	// Read from the router, not window.location, which still holds the old address on the first render after a redirect.
	const asked = useSearchParams().toString()
	const notice = attemptNotice ?? contextNotice
	const disabled = submitting !== null || loading

	// The controls are disabled while an attempt runs, which drops focus, so it is put back once they are enabled.
	useEffect(() => {
		if (disabled || !focusAfter.current) return

		focusAfter.current.focus()
		focusAfter.current = null
	}, [disabled])

	const finish = (result: AuthNotice | null, starter: HTMLElement | null) => {
		setAttemptNotice(result)
		focusAfter.current = result?.title === WRONG_CREDENTIALS_TITLE ? passwordRef.current : starter
		setSubmitting(null)
	}

	// `starter` is where focus returns when the attempt ends; Try again always hands it Sign in.
	const signInWithPassword = async (starter: HTMLElement | null) => {
		const emailOk = emailRef.current?.checkValidity() === true
		const passwordOk = password !== ''

		setEmailInvalid(!emailOk)
		setPasswordInvalid(!passwordOk)

		if (!emailOk) return emailRef.current?.focus()

		if (!passwordOk) return passwordRef.current?.focus()

		lastMethod.current = 'password'
		setAttemptNotice(null)
		setSubmitting('password')
		finish(await login(email, password), starter)
	}

	const signInWithGoogle = async (starter: HTMLElement | null) => {
		lastMethod.current = 'google'
		setAttemptNotice(null)
		setSubmitting('google')
		finish(await loginWithGoogle(), starter)
	}

	const tryAgain = async () => {
		if (lastMethod.current === 'google') return signInWithGoogle(submitRef.current)

		if (lastMethod.current === 'password') return signInWithPassword(submitRef.current)

		setAttemptNotice(null)
		setSubmitting('check')
		await recheck()
		focusAfter.current = submitRef.current
		setSubmitting(null)
	}

	const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
		event.preventDefault()
		void signInWithPassword(submitRef.current)
	}

	const handleEmail = (event: ChangeEvent<HTMLInputElement>) => {
		setEmail(event.target.value)
		setEmailInvalid(false)
	}

	const handlePassword = (event: ChangeEvent<HTMLInputElement>) => {
		setPassword(event.target.value)
		setPasswordInvalid(false)
	}

	return (
		<div className='split:grid-cols-2 split:h-dvh split:overflow-hidden grid min-h-dvh'>
			<BrandPanel />

			<main className='px-gutter flex min-h-0 items-center justify-center py-6'>
				<div className='border-border bg-surface shadow-overlay w-full max-w-md space-y-6 rounded-md border p-8'>
					<div className='flex items-center gap-3.5'>
						<LogoMark className='border-border size-12 rounded-md border' />
						<span className='text-foreground text-title font-semibold'>Folio Desk</span>
					</div>

					<div className='space-y-1'>
						<h1 className='text-foreground text-title'>Sign in to your desk</h1>
						<p className='text-muted-foreground text-body'>Use your admin email and password.</p>
					</div>

					{notice ? (
						<AuthNoticeBanner
							notice={notice}
							returnLine={destinationFrom(asked) !== '/'}
							onRetry={tryAgain}
							retryDisabled={disabled}
						/>
					) : null}

					<form
						noValidate
						aria-busy={submitting !== null}
						onSubmit={handleSubmit}
						className='space-y-4'>
						<div className='space-y-4'>
							<Label htmlFor='email' className='text-small'>
								Email
							</Label>
							<Input
								ref={emailRef}
								id='email'
								name='email'
								type='email'
								required
								value={email}
								onChange={handleEmail}
								placeholder='you@example.com'
								autoComplete='email'
								disabled={disabled}
								aria-invalid={emailInvalid}
								aria-describedby={emailInvalid ? 'email-message' : undefined}
								className={FIELD_CLASSES}
							/>
							{emailInvalid ? (
								<FieldMessage id='email-message'>{EMAIL_MESSAGE}</FieldMessage>
							) : null}
						</div>

						<div className='space-y-4'>
							<Label htmlFor='password' className='text-small'>
								Password
							</Label>
							<div className='relative'>
								<Input
									ref={passwordRef}
									id='password'
									name='password'
									type={showPassword ? 'text' : 'password'}
									value={password}
									onChange={handlePassword}
									placeholder='Enter your password'
									autoComplete='current-password'
									disabled={disabled}
									aria-invalid={passwordInvalid}
									aria-describedby={passwordInvalid ? 'password-message' : undefined}
									className={classNames(FIELD_CLASSES, 'pr-12')}
								/>
								<Button
									type='button'
									variant='ghost'
									size='icon'
									aria-label={showPassword ? 'Hide password' : 'Show password'}
									aria-pressed={showPassword}
									disabled={disabled}
									onClick={() => setShowPassword(shown => !shown)}
									className='text-muted-foreground size-control-lg absolute inset-y-0 right-0 my-auto rounded-md'>
									{showPassword ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
								</Button>
							</div>
							{passwordInvalid ? (
								<FieldMessage id='password-message'>{PASSWORD_MESSAGE}</FieldMessage>
							) : null}
						</div>

						<div className='space-y-2 pt-1.5'>
							<Button
								ref={submitRef}
								type='submit'
								variant='signal'
								disabled={disabled}
								aria-busy={submitting === 'password'}
								className='h-control-lg w-full rounded-md shadow-none'>
								{submitting === 'password' ? (
									<>
										<RefreshCw aria-hidden className='animate-spin motion-reduce:animate-none' />
										Signing in…
									</>
								) : (
									'Sign in'
								)}
							</Button>
							{submitting ? (
								<p role='status' className='text-muted-foreground text-small text-center'>
									Checking your details.
								</p>
							) : null}
						</div>

						<div className='flex items-center gap-3'>
							<span className='bg-border h-px flex-1' />
							<span className='text-muted-foreground text-small'>or</span>
							<span className='bg-border h-px flex-1' />
						</div>

						<Button
							ref={googleRef}
							type='button'
							variant='outline'
							disabled={disabled}
							aria-busy={submitting === 'google'}
							onClick={() => signInWithGoogle(googleRef.current)}
							className='h-control-lg w-full rounded-md'>
							{submitting === 'google' ? (
								<RefreshCw aria-hidden className='animate-spin motion-reduce:animate-none' />
							) : (
								<Image src={googleMark} alt='' width={16} height={16} aria-hidden />
							)}
							Continue with Google
						</Button>
					</form>

					<p className='text-muted-foreground text-small text-center'>
						Need access? Ask the site owner.
					</p>
				</div>
			</main>
		</div>
	)
}
