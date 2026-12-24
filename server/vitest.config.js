import { defineConfig } from 'vitest/config'

export default defineConfig({ test: { globalSetup: './tests/global-setup.js', testTimeout: 15_000, hookTimeout: 30_000 } })
