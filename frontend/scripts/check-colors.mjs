// Fails when a colour is written outside src/theme/colors.css. Run by "npm run lint".
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const allowedFile = join('src', 'theme', 'colors.css')

const palette =
  'white|black|slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose'
const utilities =
  'bg|text|border(?:-[xytrblse])?|outline|ring(?:-offset)?|inset-ring|shadow|inset-shadow|drop-shadow|text-shadow|fill|stroke|from|via|to|accent|caret|decoration|divide|placeholder'
const named = `${palette}|navy|grey|silver|maroon|olive|aqua|gold|crimson|tomato|coral|lightgray|lightgrey|darkgray|darkgrey|whitesmoke`

const rules = [
  ['hex colour', /#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3,4})(?![\w-])/i],
  ['colour function', /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i],
  ['Tailwind palette class', new RegExp(`(?<![\\w-])(?:${utilities})-(?:${palette})(?:-\\d{2,3})?(?![\\w-])`)],
  [
    'named colour',
    new RegExp(
      `(?:color|background|fill|stroke|border|outline|shadow)[\\w-]*["']?\\s*[:=]\\s*[^;,>\\n]*?(?<![\\w-])(?:${named})(?![\\w-])`,
      'i',
    ),
  ],
]

const files = readdirSync(join(root, 'src'), { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && /\.(?:tsx?|jsx?|css|svg|html|json)$/.test(entry.name))
  .map((entry) => join(entry.parentPath, entry.name))
  .concat(join(root, 'index.html'))

const problems = []
for (const file of files) {
  const name = relative(root, file)
  if (name === allowedFile) continue
  readFileSync(file, 'utf8')
    .split('\n')
    .forEach((line, index) => {
      for (const [label, pattern] of rules) {
        const match = line.match(pattern)
        if (match) problems.push(`${name}:${index + 1}  ${label}: ${match[0]}`)
      }
    })
}

if (problems.length > 0) {
  console.error(`Colours must be in ${allowedFile} only:\n\n${problems.join('\n')}`)
  process.exit(1)
}
console.log(`Colour check passed (${files.length} files).`)
