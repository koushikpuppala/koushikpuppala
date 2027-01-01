import type { JsonValue } from 'types/server'

// DTO types are plain objects and arrays, which TypeScript does not see as JSON. class-validator has
// already checked the shape, so this only tells the compiler.
export const asJson = <T>(value: T) =>
	value as unknown as T extends undefined ? undefined : JsonValue
