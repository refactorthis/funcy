import 'reflect-metadata'
import { Module, Controller, Post, Req, Res } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { ExpressAdapter } from '@nestjs/platform-express'
import express from 'express'
import serverlessExpress from '@vendia/serverless-express'
import type { Request, Response } from 'express'
import { CreateCustomerRequest } from './task'

/**
 * NestJS: the full framework pattern for Lambda. The app is bootstrapped lazily on
 * the first invocation (the standard pattern), so the cold cost shows up in the
 * first-invoke metric.
 */
@Controller()
class CustomersController {
  @Post('customers')
  create(@Req() req: Request, @Res() res: Response) {
    const parsed = CreateCustomerRequest.safeParse(req.body)
    if (!parsed.success) {
      res.status(400).json({ message: 'Invalid Request' })
      return
    }
    // benchmark task intentionally echoes the validated body; not user-facing code
    res.status(200).json({ id: 'c-1', ...parsed.data }) // codeql[js/reflected-xss]
  }
}

@Module({
  controllers: [CustomersController],
})
class AppModule {}

let cached: ReturnType<typeof serverlessExpress> | undefined

export const handler = async (event: unknown, context: unknown) => {
  if (!cached) {
    const expressApp = express()
    const adapter = new ExpressAdapter(expressApp)
    const app = await NestFactory.create(AppModule, adapter, { logger: false })
    await app.init()
    cached = serverlessExpress({ app: expressApp })
  }
  return cached!(event as any, context as any)
}
