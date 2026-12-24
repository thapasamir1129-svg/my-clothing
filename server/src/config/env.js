import { z } from 'zod'

const list = (s) => s.split(',').map((x) => x.trim()).filter(Boolean)

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//, 'must start with mongodb:// or mongodb+srv://'),
  // Websites allowed to call this API, separated by commas.
  CLIENT_ORIGINS: z.string().default('http://localhost:5173').transform((s) => list(s).map((o) => o.replace(/\/$/, ''))),
  // Signs login tokens. Anyone who has it can sign in as anybody, so keep it private.
  JWT_SECRET: z.string().min(32, 'must be at least 32 characters'),
  // Without an email account, reset links are printed in the server window (development only).
  SMTP_URL: z.string().default(''),
  EMAIL_FROM: z.string().default('My Clothing <no-reply@myclothing.test>'),
  REQUESTS_PER_MINUTE: z.coerce.number().int().min(1).default(300), // from one internet address
  // Photo uploads. From the Cloudinary dashboard: cloudinary://KEY:SECRET@CLOUD_NAME
  CLOUDINARY_URL: z.string().default('').transform((s, ctx) => {
    if (!s) return null
    const [, apiKey, apiSecret, cloudName] = s.match(/^cloudinary:\/\/([^:]+):([^@]+)@([\w-]+)$/) || []
    if (!cloudName) ctx.addIssue({ code: 'custom', message: 'must look like cloudinary://KEY:SECRET@CLOUD_NAME' })
    return { apiKey, apiSecret, cloudName }
  }),
  // Only needed when Node cannot look up the database address (querySrv ECONNREFUSED).
  DNS_SERVERS: z.string().default('').transform(list),
  // How many proxies sit in front of the server. Needed to see a visitor's real IP address.
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
}).refine((env) => env.NODE_ENV !== 'production' || env.SMTP_URL, { path: ['SMTP_URL'], message: 'is needed in production' })

// Stops the server at startup with a clear message, instead of failing later. Never prints the values.
export function loadEnv(source = process.env) {
  const result = schema.safeParse(source)
  if (result.success) return result.data
  const problems = result.error.issues.map((i) => `  ${i.path.join('.')}: ${source[i.path[0]] ? i.message : 'is missing'}`)
  throw new Error(`Check server/.env:\n${problems.join('\n')}`)
}
