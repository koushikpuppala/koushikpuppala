// Prisma 8 has no `contains`, so the wildcards are written by hand. `%`, `_` and backslash in the
// search text are escaped so they match literally. Prisma 7's `contains` passed them through, so a
// search for `100%` used to match every text that starts with `100`.
export const escapeLike = (text: string): string => text.replace(/[\\%_]/g, '\\$&')

export const containsPattern = (text: string): string => `%${escapeLike(text)}%`
