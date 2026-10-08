export const API_ORIGIN = import.meta.env.VITE_API_URL ?? 'http://localhost:3000'
const BASE = `${API_ORIGIN}/api/v1`
export const TOKEN_KEY = 'scrollforge_token'
export const UNAUTHORIZED_EVENT = 'scrollforge:unauthorized'

/** C5: toda resposta de erro da API é `{ error, code?, details? }`. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string,
    readonly details?: Record<string, string[]>,
  ) {
    super(message)
  }
}

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
type Query = Record<string, string | number | boolean | null | undefined>

export async function request<T>(method: Method, path: string, body?: unknown, query?: Query): Promise<T> {
  const token = localStorage.getItem(TOKEN_KEY)
  const qs = query
    ? new URLSearchParams(
        Object.entries(query)
          .filter(([, v]) => v !== undefined && v !== null && v !== '')
          .map(([k, v]) => [k, String(v)]),
      ).toString()
    : ''

  let res: Response
  try {
    res = await fetch(`${BASE}${path}${qs ? `?${qs}` : ''}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'Não foi possível conectar ao servidor.', 'network_error')
  }

  if (res.status === 204) return undefined as T
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    // Só `unauthorized` é sessão expirada; "senha atual incorreta" também é 401 e não desloga.
    if (res.status === 401 && data?.code === 'unauthorized') {
      localStorage.removeItem(TOKEN_KEY)
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT))
    }
    throw new ApiError(res.status, data?.error ?? 'Erro inesperado do servidor.', data?.code, data?.details)
  }
  return data as T
}

export const errorMessage = (err: unknown) => (err instanceof Error ? err.message : 'Erro inesperado.')

/** Primeira mensagem de cada campo do `details` de um 422 (para formulários). */
export function fieldErrors(err: unknown): Record<string, string> {
  if (!(err instanceof ApiError) || !err.details) return {}
  return Object.fromEntries(Object.entries(err.details).map(([k, v]) => [k, v[0] ?? '']))
}
