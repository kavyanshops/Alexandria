import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { accountApi } from './server/accounts.mjs'

function mountAccounts(server) {
  server.middlewares.use(accountApi(process.env.ALEXANDRIA_DB || '.alexandria/accounts.sqlite', {
    secure: process.env.ALEXANDRIA_SECURE_COOKIES === '1',
  }))
}

export default defineConfig({
  plugins: [react(), { name: 'alexandria-accounts', configureServer: mountAccounts, configurePreviewServer: mountAccounts }],
})
