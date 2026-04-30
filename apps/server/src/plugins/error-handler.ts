import type { FastifyPluginAsync } from 'fastify'
import { ZodError } from 'zod'

// ---------------------------------------------------------------------------
// Custom error classes
// ---------------------------------------------------------------------------

export class AppError extends Error {
  constructor(
    message: string,
    public statusCode: number = 500,
    public code?: string,
  ) {
    super(message)
    this.name = 'AppError'
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string, id?: string | number) {
    super(`${resource}${id !== undefined ? ` with id ${id}` : ''} not found`, 404, 'NOT_FOUND')
    this.name = 'NotFoundError'
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string = 'Unauthorized') {
    super(message, 401, 'UNAUTHORIZED')
    this.name = 'UnauthorizedError'
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string = 'Forbidden') {
    super(message, 403, 'FORBIDDEN')
    this.name = 'ForbiddenError'
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(message, 400, 'VALIDATION_ERROR')
    this.name = 'ValidationError'
  }
}

export class ConflictError extends AppError {
  constructor(resource: string, message: string) {
    super(`${resource}: ${message}`, 409, 'CONFLICT')
    this.name = 'ConflictError'
  }
}

// ---------------------------------------------------------------------------
// Plugin
// ---------------------------------------------------------------------------

export const errorHandlerPlugin: FastifyPluginAsync = async (app): Promise<void> => {
  app.setErrorHandler((error: unknown, request, reply) => {
    // Cast to Error for logging
    const err = error as Error

    // Log at appropriate level — server errors as error, client errors as warn
    if ('statusCode' in err && typeof (err as { statusCode?: number }).statusCode === 'number' && (err as { statusCode: number }).statusCode >= 500) {
      request.log.error({ err, url: request.url }, 'Server error')
    } else {
      request.log.warn({ err, url: request.url }, 'Client error')
    }

    // Zod validation errors
    if (error instanceof ZodError) {
      return reply.status(400).send({
        success: false,
        error: 'Validation failed',
        details: error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        })),
      })
    }

    // Custom AppError hierarchy
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send({
        success: false,
        error: error.message,
        code: error.code,
      })
    }

    // Fastify built-in errors (already carry statusCode)
    if ('statusCode' in err && typeof (err as { statusCode?: number }).statusCode === 'number') {
      return reply.status((err as { statusCode: number }).statusCode).send({
        success: false,
        error: err.message,
      })
    }

    // Unknown / unexpected errors — hide internals from the client
    return reply.status(500).send({
      success: false,
      error: 'Internal server error',
    })
  })
}
