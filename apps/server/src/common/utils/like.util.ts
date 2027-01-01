// Prisma 8 has no `contains`, so the wildcards are written by hand. PostgreSQL's LIKE reads a
// backslash as its escape character, so `%`, `_` and `\` in the search text are escaped to match
// literally, as the old `contains` did.
export const containsPattern = (text: string): string => `%${text.replace(/[\\%_]/g, '\\$&')}%`
