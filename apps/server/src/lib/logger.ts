import pino from 'pino'

/**
 * Shared logger factory.
 * Level is controlled centrally — calling updateLevel() affects all child loggers.
 */

let currentLevel: string = 'info'

const rootLogger = pino({
  level: currentLevel,
  transport: process.env.NODE_ENV !== 'production'
    ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname',
        },
      }
    : undefined,
})

/**
 * Create a named child logger.
 * All loggers share the same level, controlled by updateLevel().
 */
export function getLogger(name: string): pino.Logger {
  return rootLogger.child({ name })
}

/**
 * Update the log level for ALL loggers created via getLogger().
 * Call this on startup (from DB settings) and when settings change.
 */
export function updateLogLevel(level: string): void {
  const valid = ['fatal', 'error', 'warn', 'info', 'debug', 'trace']
  const normalized = valid.includes(level) ? level : 'info'
  currentLevel = normalized
  rootLogger.level = normalized
}

/**
 * Get the current effective log level.
 */
export function getCurrentLevel(): string {
  return currentLevel
}
