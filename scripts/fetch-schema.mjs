// Обновляет openapi/schema.json с запущенного бэкенда.
// Адрес берётся из VITE_API_TARGET (по умолчанию http://127.0.0.1:8000).
// После обновления: npm run api:types и npm run check.
import { writeFile } from 'node:fs/promises'

const target = process.env.VITE_API_TARGET ?? 'http://127.0.0.1:8000'
const url = new URL('/api/schema/?format=json', target)

const response = await fetch(url)
if (!response.ok) {
  console.error(`Схема не получена: ${url} ответил ${response.status}`)
  process.exit(1)
}
// Текст сохраняется как есть: JSON.parse округлил бы большие числа в схеме.
const text = await response.text()
await writeFile(new URL('../openapi/schema.json', import.meta.url), text.endsWith('\n') ? text : `${text}\n`)
console.log(`openapi/schema.json обновлён из ${url}`)
