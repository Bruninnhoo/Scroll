import type { FastifyError, FastifyInstance } from 'fastify'
import { ZodError } from 'zod'

/** Erro de domínio: mensagem em pt-BR + status. */
export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    message: string,
    readonly code?: string,
    readonly details?: Record<string, string[]>,
  ) {
    super(message)
  }
}

/** 422 com o mesmo `details` do ZodError (C5). */
export class ValidationError extends AppError {
  constructor(details: Record<string, string[]>, message = 'Dados inválidos') {
    super(422, message, 'validation_error', details)
  }
}

/** C5: toda resposta de erro é { error, code?, details? }. */
export function registerErrorHandler(app: FastifyInstance) {
  app.setErrorHandler((raw, _req, reply) => {
    const err = raw as FastifyError
    if (err instanceof AppError) {
      return reply.status(err.statusCode).send({ error: err.message, code: err.code, details: err.details })
    }
    if (err instanceof ZodError) {
      const details: Record<string, string[]> = {}
      for (const issue of err.issues) {
        const path = issue.path.join('.') || '_'
        ;(details[path] ??= []).push(issue.message)
      }
      return reply.status(422).send({ error: 'Dados inválidos', code: 'validation_error', details })
    }
    if (err.validation) {
      return reply.status(422).send({ error: 'Dados inválidos', code: 'validation_error' })
    }
    if (err.statusCode && err.statusCode < 500) {
      return reply.status(err.statusCode).send({ error: err.message, code: err.code })
    }
    app.log.error(err)
    return reply.status(500).send({ error: 'Erro interno do servidor', code: 'internal_error' })
  })

  app.setNotFoundHandler((_req, reply) =>
    reply.status(404).send({ error: 'Recurso não encontrado', code: 'not_found' }),
  )
}
