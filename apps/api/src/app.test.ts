import { expect, test } from 'vitest'
import { buildApp } from './app.js'
import { AppError } from './lib/errors.js'

test('GET /health responde ok', async () => {
  const app = await buildApp()
  const res = await app.inject({ method: 'GET', url: '/health' })
  expect(res.statusCode).toBe(200)
  expect(res.json().ok).toBe(true)
  await app.close()
})

test('erros seguem o formato C5 { error, code }', async () => {
  const app = await buildApp()
  app.get('/boom', async () => {
    throw new AppError(403, 'Apenas o Mestre pode fazer isso', 'forbidden')
  })
  app.get('/private', { preHandler: app.requireUser }, async () => ({ ok: true }))

  expect((await app.inject('/boom')).json()).toEqual({
    error: 'Apenas o Mestre pode fazer isso',
    code: 'forbidden',
  })
  expect((await app.inject('/nao-existe')).json()).toEqual({
    error: 'Recurso não encontrado',
    code: 'not_found',
  })

  const unauth = await app.inject('/private')
  expect(unauth.statusCode).toBe(401)
  expect(unauth.json().code).toBe('unauthorized')

  const token = app.jwt.sign({ sub: 'u1' })
  const ok = await app.inject({ url: '/private', headers: { authorization: `Bearer ${token}` } })
  expect(ok.statusCode).toBe(200)

  await app.close()
})
