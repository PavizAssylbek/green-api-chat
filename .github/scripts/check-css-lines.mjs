import { globSync, readFileSync } from 'node:fs'
import process from 'node:process'

const maxLines = 100
for (const path of globSync('src/**/*.css')) {
  const count = readFileSync(path, 'utf8').replace(/\n$/, '').split('\n').length
  if (count > maxLines) {
    process.stderr.write(`${path} has ${count} lines (maximum ${maxLines})\n`)
    process.exitCode = 1
  }
}
