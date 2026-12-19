/**
 * Paginated listings: page 2+ is its own page for search engines, with a
 * canonical to itself (`?page=2`), not to page 1. Otherwise Google treats it
 * as a copy of page 1 and may never index the products only listed there.
 */

type QueryValue = string | string[] | undefined

/** The listing page number from `?page=`, 1 when missing or invalid. */
export const pageNumberOf = (page: QueryValue): number => {
  const n = Number(Array.isArray(page) ? page[0] : page)
  return Number.isInteger(n) && n > 1 ? n : 1
}

/** `?page=N` for page 2+, else "" (page 1 is the plain URL). */
export const pageQuery = (page: number): string => (page > 1 ? `?page=${page}` : "")
