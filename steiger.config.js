import { defineConfig } from 'steiger'
import fsd from '@feature-sliced/steiger-plugin'

export default defineConfig([
  ...fsd.configs.recommended,
  {
    // Both widgets, their features and the chat model belong to one messenger page.
    files: [
      './src/entities/chat/**',
      './src/features/start-chat/**',
      './src/features/send-message/**',
      './src/widgets/chat-list/**',
      './src/widgets/conversation/**',
    ],
    rules: { 'fsd/insignificant-slice': 'off' },
  },
])
