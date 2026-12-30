import { defineConfig } from 'steiger'
import fsd from '@feature-sliced/steiger-plugin'

export default defineConfig([
  ...fsd.configs.recommended,
  {
    // A single messenger page owns both widgets. Keep their actions independent of layout.
    rules: { 'fsd/insignificant-slice': 'off' },
  },
])
