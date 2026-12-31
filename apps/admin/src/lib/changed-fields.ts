// Only the fields that differ go to the API, so a switch flipped after the form loaded is not overwritten.
export const changedFields = <P extends object>(next: P, base: P): Partial<P> =>
	Object.fromEntries(
		Object.entries(next).filter(
			([key, value]) => JSON.stringify(value) !== JSON.stringify(base[key as keyof P]),
		),
	) as Partial<P>
