export const THROTTLE_TTL_MS = 60_000

// A request limit per minute that an environment variable can change, read on each request, so a test
// suite signing in many times from one address can raise it without a rebuild.
export const perMinute = (name: string, fallback: number) => () => {
	const value = Number(process.env[name])

	return Number.isInteger(value) && value > 0 ? value : fallback
}
