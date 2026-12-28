import { NextResponse } from 'next/server'
import { z } from 'zod'

const CreateCustomerRequest = z.object({
  name: z.string(),
  age: z.number(),
})

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ message: 'Invalid Request' }, { status: 400 })
  }

  const parsed = CreateCustomerRequest.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ message: 'Invalid Request' }, { status: 400 })
  }

  return NextResponse.json({ id: 'c-1', ...parsed.data })
}
