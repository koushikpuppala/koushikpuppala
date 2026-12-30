export const SESSION_COOKIE = 'folio_session'

// The API reads the session id from this header; it has its own copy of the name.
export const SESSION_ID_HEADER = 'X-Session-Id'

// 400 days is the longest a browser keeps a cookie, so the id lives as long as the Firebase sign in.
export const SESSION_COOKIE_MAX_AGE = 400 * 24 * 60 * 60
