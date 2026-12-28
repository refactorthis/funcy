import { describe, it, expect, vi } from 'vitest'
import { api, res } from '@api'
import cloudWatchMetricsMiddleware from '@middy/cloudwatch-metrics'
import { defaultHttpPipeline } from '../../../src/integrations/api/http-pipeline'
import * as events from '../../mocks/api-proxy-events'
import { ctx } from '../../mocks/lambda-context'
import { logger } from '../../mocks/logger.mock'

describe('pipeline', () => {
  it('should enable security headers if specified', async () => {
    // NOTE: fresh event per invocation — middy's normalizer middlewares mutate the event
    const handler = () => ({ ...res.ok(), headers: { 'X-Powered-By': 'myserver' } })

    // without the security middleware, response headers pass through untouched
    const disabled = api({ handler })
    const r1 = await disabled({ ...events.payloadV2 }, ctx())
    expect(r1.headers?.['X-Powered-By']).toBe('myserver')

    // with the security middleware, identifying headers are stripped by default (middy v7)
    const enabled = api({ middleware: defaultHttpPipeline({ security: {} }), handler })
    const r2 = await enabled({ ...events.payloadV2 }, ctx())
    expect(r2.headers?.['X-Powered-By']).toBeUndefined()

    // opting out of poweredBy stripping preserves them
    const preserved = api({
      middleware: defaultHttpPipeline({ security: { poweredBy: false } }),
      handler,
    })
    const r3 = await preserved({ ...events.payloadV2 }, ctx())
    expect(r3.headers?.['X-Powered-By']).toBe('myserver')
  })

  it('should enable full input/output logging if debug mode', async () => {
    const log = logger()
    const disabled = api({
      monitoring: { logger: log, logLevel: 'info' },
      handler: () => res.ok(),
    })

    await disabled({ ...events.payloadV2 }, ctx())
    expect(log.debug).not.toHaveBeenCalled()

    const enabled = api({
      monitoring: { logger: log, logLevel: 'debug' },
      handler: () => res.ok(),
    })

    await enabled({ ...events.payloadV2 }, ctx())
    expect(log.debug).toHaveBeenCalled()
  })

  // TODO Need to mock the embedded metrics provider
  it.skip('should enable cloudwatch metrics if specified', async () => {
    const disabled = api({
      handler: ({ context }) => res.ok({ metrics: !!context.metrics }),
    })

    const r1 = await disabled({ ...events.payloadV2 }, ctx())
    expect(JSON.parse(r1.body as unknown as string).metrics).toBeUndefined()

    const enabled = api({
      middleware: [cloudWatchMetricsMiddleware({ namespace: 'my-namespace' })],
      handler: ({ context }) => {
        return res.ok({ metrics: !!context.metrics })
      },
    })

    const r2 = await enabled({ ...events.payloadV2 }, ctx())
    expect(JSON.parse(r2.body as unknown as string).metrics).toBeDefined()
  })

  it('should add extra middleware to the pipeline if specified', async () => {
    const middleware = { before: vi.fn() }
    const fn = api({
      middleware: [middleware],
      handler: () => res.ok(),
    })

    await fn({ ...events.payloadV2 }, ctx())
    expect(middleware.before).toHaveBeenCalled()
  })

  it('should enable CORS middleware if specified', async () => {
    const disabled = api({ handler: () => res.ok() })

    const r1 = await disabled({ ...events.payloadV2 }, ctx())
    expect(r1.headers?.['Access-Control-Allow-Origin']).toBeUndefined()

    const enabled = api({
      middleware: defaultHttpPipeline({ cors: { origin: 'web.mysite.com' } }),
      handler: () => res.ok(),
    })

    const r2 = await enabled({ ...events.payloadV2 }, ctx())
    expect(r2.headers?.['Access-Control-Allow-Origin']).toBe('web.mysite.com')
  })
})
