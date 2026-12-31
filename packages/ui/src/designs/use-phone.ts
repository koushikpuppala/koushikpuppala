'use client'

import { useEffect, useState } from 'react'

const PHONE_QUERY = '(max-width: 639px)'

export const usePhone = (): boolean => {
	const [phone, setPhone] = useState(false)

	useEffect(() => {
		if (typeof window.matchMedia !== 'function') return

		const query = window.matchMedia(PHONE_QUERY)
		const update = () => setPhone(query.matches)

		update()
		query.addEventListener('change', update)

		return () => query.removeEventListener('change', update)
	}, [])

	return phone
}
