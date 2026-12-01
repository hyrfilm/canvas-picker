import { defineConfig } from 'vitest/config'
import { playwright } from '@vitest/browser-playwright'
import { chromeLaunchOptions } from './test/chrome.mjs'

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: [
        'src/color-index.ts',
        'src/coordinates.ts',
        'src/find.ts',
        'src/gesture.ts',
        'src/hover.ts',
        'src/index-buffer.ts',
        'src/index.ts',
        'src/pointer.ts',
        'src/registry.ts',
        'src/shapes.ts',
      ],
      reporter: ['text', 'html'],
    },
    browser: {
      enabled: true,
      headless: true,
      provider: playwright({ launchOptions: chromeLaunchOptions }),
      instances: [{ browser: 'chromium' }],
    },
  },
})
