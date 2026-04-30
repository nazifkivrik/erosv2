import 'dotenv/config'
import { createApp } from './app'
import { createContainer } from './container'

const PORT = Number(process.env.PORT) || 3001
const DB_PATH = process.env.DB_PATH || './data/eros.db'

async function start(): Promise<void> {
  const container = await createContainer({ dbPath: DB_PATH })

  // Read log_level from DB settings before creating app
  const settingsLogLevel = await container.cradle.settingsRepository.findByKey('log_level')
  const logLevel = settingsLogLevel?.value ?? 'info'

  const app = await createApp({ container, logLevel })

  await app.listen({ port: PORT, host: '0.0.0.0' })
  console.log(`Server listening on http://0.0.0.0:${PORT}`)
}

start().catch((err) => {
  console.error('Failed to start server:', err)
  process.exit(1)
})