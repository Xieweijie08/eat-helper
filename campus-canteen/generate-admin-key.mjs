import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const directory = fileURLToPath(new URL('.', import.meta.url))
const storageRoot = resolve(process.env.CANTEEN_DATA_DIR || resolve(directory, 'backend/data'))
const secretFile = resolve(storageRoot, 'admin-key.txt')

mkdirSync(storageRoot, { recursive: true })
if (!existsSync(secretFile)) {
  writeFileSync(secretFile, randomBytes(24).toString('base64url') + '\n', { flag: 'wx', mode: 0o600 })
}

console.log(readFileSync(secretFile, 'utf8').trim())
console.log(secretFile)
