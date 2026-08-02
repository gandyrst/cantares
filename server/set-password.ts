import fs from 'node:fs'
import path from 'node:path'
import { randomBytes, scryptSync } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const USERS_FILE = path.join(path.resolve(__dirname, '..'), 'data', 'users.json')

interface User {
  username: string
  salt: string
  hash: string
}

const [username, password] = process.argv.slice(2)
if (!username || !password) {
  console.error('Uso: pnpm passwd <usuario> <contraseña>')
  process.exit(1)
}

fs.mkdirSync(path.dirname(USERS_FILE), { recursive: true })
let users: User[] = []
try {
  users = JSON.parse(fs.readFileSync(USERS_FILE, 'utf-8')) as User[]
} catch {
  users = []
}

const salt = randomBytes(16).toString('hex')
const hash = scryptSync(password, salt, 64).toString('hex')
const idx = users.findIndex((u) => u.username === username)
if (idx >= 0) users[idx] = { username, salt, hash }
else users.push({ username, salt, hash })

fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2))
console.log(`Contraseña de "${username}" actualizada.`)
