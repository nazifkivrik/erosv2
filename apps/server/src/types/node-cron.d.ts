declare module 'node-cron' {
  interface ScheduledTask {
    stop(): void
  }
  export function schedule(expression: string, func: () => void | Promise<void>): ScheduledTask
  export function schedule(expression: string, func: () => void | Promise<void>, options: { scheduled: boolean }): ScheduledTask
  export function validate(expression: string): boolean
}