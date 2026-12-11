import { defineConfig, loadEnv, Modules } from "@medusajs/framework/utils"

loadEnv(process.env.NODE_ENV || 'development', process.cwd())

export default defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    redisUrl: process.env.REDIS_URL,
    http: {
      storeCors: process.env.STORE_CORS || "http://localhost:3000,http://192.168.0.115:3000",
      adminCors: process.env.ADMIN_CORS || "http://localhost:7000,http://localhost:9000,http://192.168.0.115:9000",
      authCors: process.env.AUTH_CORS || "http://localhost:3000,http://localhost:9000,http://192.168.0.115:3000",
      jwtSecret: process.env.JWT_SECRET || "supersecret",
      cookieSecret: process.env.COOKIE_SECRET || "supersecret",
    },
  },
  admin: {
    // Вимикає Vite HMR WebSocket в Docker (зупиняє ERR_CONNECTION_REFUSED на порт 33841)
    vite: () => ({
      server: {
        hmr: false,
      },
    }),
  },
  modules: {
    [Modules.CACHE]: {
      resolve: "@medusajs/medusa/cache-redis",
      options: { redisUrl: process.env.REDIS_URL },
    },
    [Modules.EVENT_BUS]: {
      resolve: "@medusajs/medusa/event-bus-redis",
      options: { redisUrl: process.env.REDIS_URL },
    },
    [Modules.WORKFLOW_ENGINE]: {
      resolve: "@medusajs/medusa/workflow-engine-redis",
      options: { redis: { url: process.env.REDIS_URL } },
    },
    [Modules.FILE]: {
      resolve: "@medusajs/medusa/file",
      options: {
        providers: [
          {
            resolve: "@medusajs/medusa/file-local",
            options: {
              config: {
                upload_dir: "static",
                backend_url: "http://localhost:9000/static",
              },
            },
          },
        ],
      },
    },
  },
})
