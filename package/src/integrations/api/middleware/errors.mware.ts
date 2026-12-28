import { MiddlewareObj, Request } from '@middy/core'

export type ErrorFormat = 'json' | 'problem'

interface FuncyHttpError extends Error {
  statusCode?: number
  status?: number
  expose?: boolean
  type?: string
  details?: unknown
  headers?: Record<string, string>
}

const isJsonStructured = (text: string): boolean => {
  if (typeof text !== 'string') return false
  return text.charCodeAt(0) === 123 || text.charCodeAt(0) === 91 // '{' or '['
}

const title = (statusCode: number): string =>
  ({
    400: 'Bad Request',
    401: 'Unauthorized',
    403: 'Forbidden',
    404: 'Not Found',
    405: 'Method Not Allowed',
    408: 'Request Timeout',
    409: 'Conflict',
    413: 'Payload Too Large',
    415: 'Unsupported Media Type',
    422: 'Unprocessable Content',
    429: 'Too Many Requests',
    500: 'Internal Server Error',
    501: 'Not Implemented',
    503: 'Service Unavailable',
  })[statusCode] ?? 'Error'

/**
 * Error responder middleware.
 *
 * Replaces @middy/http-error-handler so both response formats can share one code path:
 *
 *  - 'json' (default): `{ statusCode, message }` — backwards compatible shape.
 *  - 'problem': RFC 9457 Problem Details (`application/problem+json`).
 *
 * Security: `detail` (and validation `details`) are only included for client errors
 * (4xx) or when the error is explicitly marked `expose`. Server errors (5xx) never
 * leak internals to the client — they are still logged by the error logger.
 */
export default (opts?: { format?: ErrorFormat }): MiddlewareObj => {
  const format = opts?.format ?? 'json'

  return {
    onError: async (request: Request) => {
      const error = request.error as FuncyHttpError | null
      if (error == null) return

      const statusCode = error?.statusCode ?? error?.status ?? 500
      // client errors are the caller's own problem; server errors are ours to keep
      const expose = statusCode < 500 || error?.expose === true

      // merge (rather than replace) so headers already set by onError middlewares
      // that ran before us (e.g. CORS) are preserved
      const existing = (request.response ?? {}) as {
        statusCode?: number
        headers?: Record<string, string>
      }

      if (format === 'problem') {
        request.response = {
          ...existing,
          statusCode,
          headers: {
            ...existing.headers,
            ...(error?.headers ?? {}),
            'Content-Type': 'application/problem+json',
          },
          body: JSON.stringify({
            type: error?.type ?? 'about:blank',
            title: title(statusCode),
            status: statusCode,
            ...(expose && error?.message ? { detail: error.message } : {}),
            ...(expose && error?.details !== undefined ? { details: error.details } : {}),
          }),
        }
        return
      }

      // 'json' mode — backwards compatible with @middy/http-error-handler:
      // - validation errors (which carry a `details` member) serialize as
      //   `{ message, details }`, matching the legacy body shape
      // - any other error message is used verbatim as the body, with
      //   content-type detection for pre-structured JSON bodies
      const message = error?.message
      if (expose && message) {
        const body =
          error?.details !== undefined ?
            JSON.stringify({ message, details: error.details })
          : message
        request.response = {
          ...existing,
          statusCode,
          headers: {
            ...existing.headers,
            ...(error?.headers ?? {}),
            'Content-Type':
              error?.details !== undefined || isJsonStructured(message) ?
                'application/json'
              : 'text/plain',
          },
          body,
        }
        return
      }

      request.response = {
        ...existing,
        statusCode: 500,
        headers: {
          ...existing.headers,
          ...(error?.headers ?? {}),
        },
      }
    },
  }
}
