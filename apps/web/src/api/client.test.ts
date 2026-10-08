import { afterEach, expect, test, vi } from 'vitest'
import { ApiError, TOKEN_KEY, UNAUTHORIZED_EVENT, request } from './client'

const reply = (status: number, body: unknown) =>
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(body), { status }))

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

test('401 de sessão expirada desloga; 401 de senha atual incorreta não', async () => {
  const onUnauthorized = vi.fn()
  window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized)

  localStorage.setItem(TOKEN_KEY, 'jwt')
  reply(401, { error: 'Senha atual incorreta.', code: 'invalid_password' })
  await expect(request('PATCH', '/users/me', {})).rejects.toMatchObject({ code: 'invalid_password' })
  expect(localStorage.getItem(TOKEN_KEY)).toBe('jwt')
  expect(onUnauthorized).not.toHaveBeenCalled()

  reply(401, { error: 'Não autenticado', code: 'unauthorized' })
  await expect(request('GET', '/users/me')).rejects.toBeInstanceOf(ApiError)
  expect(localStorage.getItem(TOKEN_KEY)).toBeNull()
  expect(onUnauthorized).toHaveBeenCalledOnce()
})

test('422 expõe details do C5 e query string ignora vazios', async () => {
  const fetch = reply(422, { error: 'Dados inválidos', code: 'validation_error', details: { name: ['Nome é obrigatório'] } })
  const err = (await request('GET', '/libraries', undefined, { q: '', page: 2, tags: undefined }).catch((e) => e)) as ApiError
  expect(err.details).toEqual({ name: ['Nome é obrigatório'] })
  expect(String(fetch.mock.calls[0]![0])).toMatch(/\/api\/v1\/libraries\?page=2$/)
})
