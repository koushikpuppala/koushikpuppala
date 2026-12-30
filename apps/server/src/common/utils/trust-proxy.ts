// A client must not be able to choose its own address, so trusting every hop is refused: Express would
// then believe whatever the first entry of X-Forwarded-For says.
export const parseTrustProxy = (value: string): boolean | number | string => {
	const raw = value.trim()

	if (raw === 'false') return false

	if (raw === 'true')
		throw new Error(
			'TRUST_PROXY=true trusts every hop, so any client could choose its own IP address. ' +
				'Use a hop count (1), "loopback", or a list of subnets instead.',
		)

	return /^\d+$/.test(raw) ? Number.parseInt(raw, 10) : raw
}
