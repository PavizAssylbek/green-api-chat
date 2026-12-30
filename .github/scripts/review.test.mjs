import { test } from 'node:test'
import assert from 'node:assert/strict'
import { review } from './review.mjs'

const config = {
  GITHUB_REPOSITORY: 'example/chat',
  GITHUB_SHA: 'a'.repeat(40),
  HEAD_SHA: 'b'.repeat(40),
  REVIEW_MODEL: 'example',
  GH_TOKEN: 'read-only',
  OPENAI_API_KEY: 'mock-only',
}

test('only sends source patches and escapes untrusted review text', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.startsWith('https://api.github.com/')) {
      assert.equal(options.headers.Authorization, 'Bearer read-only')
      return Response.json({
        files: [
          { filename: '.env', patch: 'private' },
          { filename: 'src/app/App.tsx', patch: '+hello' },
        ],
      })
    }
    assert.equal(url, 'https://api.openai.com/v1/responses')
    assert.equal(options.headers.Authorization, 'Bearer mock-only')
    const body = JSON.parse(options.body)
    assert.equal(body.store, false)
    assert.deepEqual(JSON.parse(body.input), [
      { filename: 'src/app/App.tsx', patch: '+hello' },
    ])
    return Response.json({
      status: 'completed',
      output: [{ content: [{ type: 'output_text', text: '</pre><img>' }] }],
    })
  })
  assert.match(await review(config), /&lt;\/pre&gt;&lt;img&gt;/)
  assert.equal(fetch.mock.callCount(), 2)
})
test('rejects an invalid revision before any network request', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => assert.fail())
  await assert.rejects(
    review({ ...config, HEAD_SHA: 'main' }),
    /full commit SHA/,
  )
  assert.equal(fetch.mock.callCount(), 0)
})
for (const [reason, patch] of [
  ['missing', undefined],
  ['oversized', 'a'.repeat(30001)],
  ['sensitive', 'sk-' + 'x'.repeat(30)],
]) {
  test('blocks inference when the patch is ' + reason, async (t) => {
    const fetch = t.mock.method(globalThis, 'fetch', async () =>
      Response.json({ files: [{ filename: 'src/api.ts', patch }] }),
    )
    await assert.rejects(
      review(config),
      /Missing patch|smaller change|credential/,
    )
    assert.equal(fetch.mock.callCount(), 1)
  })
}
