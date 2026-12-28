// The browser and server halves of a build each name the stylesheet by its
// contents. If they disagree, pages ask for a file that doesn't exist and lose
// all their styling, so fail the build instead.
import { existsSync } from 'node:fs'

const asset = /\/assets\/[\w.-]+\.css\b/g
const missing = new Set<string>()
let found = 0
for await (const file of new Bun.Glob('dist/server/**/*.js').scan())
  for (const [path] of (await Bun.file(file).text()).matchAll(asset)) {
    found++
    if (!existsSync('dist/client' + path)) missing.add(path)
  }
if (!found || missing.size) {
  console.error(
    found
      ? 'The build is missing stylesheets its pages use: ' + [...missing]
      : 'The build has no stylesheet for its pages.'
  )
  process.exit(1)
}
