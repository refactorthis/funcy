import { describe, it, expect, vi } from 'vitest'
import { createApi } from '@api'
import pipeline from '@api/middleware/api.pipeline'
import { logger } from '../../mocks/logger.mock'

vi.mock('@api/middleware/api.pipeline', () => ({
  default: vi.fn().mockReturnValue({ handler: () => {} }),
}))

describe('options', () => {
  it('should use default options if none specified', () => {
    const api = createApi()
    expect(api.defaultOptions?.monitoring?.logLevel).toBe('info')
  })

  it('should merge & override defaults with api level options if specified', () => {
    const api = createApi({
      monitoring: {
        logLevel: 'debug',
      },
      middleware: [],
    })
    expect(api.defaultOptions?.monitoring?.logLevel).toBe('debug')
    expect(api.defaultOptions?.middleware).toStrictEqual([])
  })

  it('should merge & override api level options with handler options if specified', () => {
    const log = logger()
    const api = createApi({
      monitoring: {
        logger: log,
        logLevel: 'error',
      },
      middleware: [{ before: () => {} }],
    })

    const handlerMiddleware = [{ after: () => {} }]
    api({
      middleware: handlerMiddleware,
      handler: () => {
        return {
          statusCode: 200,
          body: {},
        }
      },
    })

    const opts = vi.mocked(pipeline).mock.lastCall?.[0]

    expect(opts?.monitoring?.logLevel).toBe('error')
    expect(opts?.monitoring?.logger).toBe(log)
    // NOTE: middleware arrays replace (not merge) — see core/merge.ts
    expect(opts?.middleware).toBe(handlerMiddleware)
  })

  it('should throw a migration error for removed http middleware options', () => {
    expect(() =>
      createApi({
        // @ts-expect-error http cors moved to defaultHttpPipeline
        http: { cors: { origin: 'myorigin.com' } },
      }),
    ).toThrow(/defaultHttpPipeline/)

    expect(() =>
      createApi({
        // @ts-expect-error function.middleware moved to top-level middleware
        function: { middleware: [] },
      }),
    ).toThrow(/middleware/)
  })

  it('should throw a migration error for monitoring.cloudWatchMetrics', () => {
    expect(() =>
      createApi({
        // @ts-expect-error cloudWatchMetrics moved to defaultHttpPipeline
        monitoring: { cloudWatchMetrics: { namespace: 'ns' } },
      }),
    ).toThrow(/cloudWatchMetrics/)
  })
})
