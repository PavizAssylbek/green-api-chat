import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary', 'lcov'],
      include: [
        'src/app/sessionSnapshot.ts',
        'src/**/model/**/*.ts',
        'src/shared/api/**/*.ts',
        'src/entities/chat/lib/*.ts',
      ],
      exclude: ['**/*.test.ts', '**/types.ts', '**/index.ts', '**/*Fixture.ts'],
      thresholds: { lines: 85, branches: 75, functions: 85, statements: 85 },
    },
  },
})
