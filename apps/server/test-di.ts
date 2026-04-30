import { createContainer } from './src/container.ts'
import Fastify from 'fastify'

async function main() {
  const container = createContainer({ dbPath: './data/eros.db' })
  const diScope = { ...container.cradle }

  console.log('diScope.db:', typeof diScope.db)
  console.log('diScope.settingsController:', typeof diScope.settingsController)
  console.log('settingsCtrl.db:', typeof (diScope.settingsController as any).settingsService.settingsRepo.db)

  const app = Fastify({ logger: false })
  app.decorate('diScope', diScope)

  app.get('/test', async (req, reply) => {
    const ctrl = app.diScope.settingsController as any
    console.log('Route ctrl type:', typeof ctrl)
    console.log('Route settingsService type:', typeof ctrl?.settingsService)
    console.log('Route repo type:', typeof ctrl?.settingsService?.settingsRepo)
    console.log('Route db type:', typeof ctrl?.settingsService?.settingsRepo?.db)
    return { dbType: typeof ctrl?.settingsService?.settingsRepo?.db }
  })

  const response = await app.inject({ method: 'GET', url: '/test' })
  console.log('Response:', response.body)
  await app.close()
}

main().catch(e => console.error(e))
