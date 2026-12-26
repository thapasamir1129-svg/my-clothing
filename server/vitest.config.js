import { availableParallelism } from 'node:os'
import { defineConfig } from 'vitest/config'

// At most 6 files at once: with more, a small computer gets so slow that tests time out.
export default defineConfig({ test: { globalSetup: './tests/global-setup.js', maxWorkers: Math.min(6, Math.max(1, availableParallelism() - 1)), testTimeout: 15_000, hookTimeout: 30_000 } })
