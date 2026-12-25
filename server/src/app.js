import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import morgan from 'morgan'
import { errorHandler, notFound } from './middleware/errors.js'
import { checkOrigin, limitRequests } from './middleware/security.js'
import { createRoutes } from './routes/index.js'

// Builds the app without starting it, so tests can use it directly.
export function createApp({ clientOrigins, trustProxy = 0, requestsPerMinute = 300, log = false, config = {}, routes = createRoutes() }) {
  const app = express()
  app.set('trust proxy', trustProxy)
  app.set('config', config) // { jwtSecret, secureCookies, clientUrl, sendEmail, cloudinary, providers }
  app.use(helmet())
  if (log) app.use(morgan('dev'))
  app.use(cors({ origin: clientOrigins, credentials: true }))
  app.use(limitRequests({ limit: requestsPerMinute }))
  app.use(checkOrigin(clientOrigins))
  app.use(express.json({ limit: '100kb' }))
  app.use(cookieParser())
  app.use('/api/v1', routes)
  app.use(notFound)
  app.use(errorHandler)
  return app
}
