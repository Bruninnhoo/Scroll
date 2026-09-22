// RN-17: limites por IP. Arquivo separado porque os demais testes desligam o rate limit.
import { expect, test } from 'vitest'
import { buildApp } from '../app.js'

test('RN-17: login é limitado a 10/min por IP', async () => {
  const app = await buildApp()
  const login = () =>
    app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: { email: 'a@b.com', password: 'x' } })

  const codes: number[] = []
  for (let i = 0; i < 11; i++) codes.push((await login()).statusCode)

  expect(codes.filter((c) => c === 429)).toHaveLength(1)
  expect(codes[10]).toBe(429)
  await app.close()
})
