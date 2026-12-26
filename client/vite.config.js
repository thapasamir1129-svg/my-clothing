import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// "npm run preview" and the browser checks send the same protective headers as the hosted website.
// PAY_SITE: the stand-in payment site, which the browser checks may also send a form to.
const headers = Object.fromEntries(JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url))).headers[0].headers
  .map(({ key, value }) => [key, process.env.PAY_SITE ? value.replace("form-action 'self'", `form-action 'self' ${process.env.PAY_SITE}`) : value]))

export default defineConfig({
  preview: { headers },
  plugins: [react(), tailwindcss()],
  server: { proxy: { '/api': process.env.API_URL || 'http://localhost:5000' } }, // the browser checks use another port
})
