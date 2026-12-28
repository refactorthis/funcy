import express from 'express'
import serverlessExpress from '@vendia/serverless-express'
import { CreateCustomerRequest, okResponse, badRequestResponse } from './task'

/** Express wrapped for lambda via @vendia/serverless-express — the common
 * "full framework on Lambda" pattern that funcy exists to avoid. */
const app = express()
app.use(express.json())

app.post('/customers', (req, res) => {
  const parsed = CreateCustomerRequest.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ message: 'Invalid Request' })
    return
  }
  res.status(200).json({ id: 'c-1', ok: true, age: parsed.data.age })
})

export const handler = serverlessExpress({ app })
