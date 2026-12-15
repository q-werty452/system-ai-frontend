import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { describe, expect, it } from 'vitest'
import {
  CHANNEL_LABELS,
  ORGANIZATION_TYPE_LABELS,
  PRIORITY_LABELS,
  RESULT_LABELS,
  STATUS_GROUPS,
  STATUS_LABELS,
} from '../lib/labels'
import { ALLOWED_TRANSITIONS } from '../lib/workflow'

// Сверка фронта со снимком OpenAPI-схемы бэкенда (openapi/schema.json).

interface Schema {
  paths: Record<string, Record<string, unknown>>
  components: { schemas: Record<string, { enum?: string[] }> }
}

const root = process.cwd()
const schema = JSON.parse(readFileSync(join(root, 'openapi', 'schema.json'), 'utf8')) as Schema

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return name === 'test' ? [] : sourceFiles(path)
    return /\.(ts|tsx)$/.test(name) && !name.endsWith('.test.ts') && !name.endsWith('.d.ts') ? [path] : []
  })
}

function usedCalls(): { method: string; path: string; file: string }[] {
  const pattern = /api\.(GET|POST|PATCH|PUT|DELETE)\(\s*'([^']+)'/g
  return sourceFiles(join(root, 'src')).flatMap((file) =>
    [...readFileSync(file, 'utf8').matchAll(pattern)].map((match) => ({
      method: match[1].toLowerCase(),
      path: match[2],
      file: file.replace(root, ''),
    })),
  )
}

function enumOf(name: string): string[] {
  return schema.components.schemas[name]?.enum ?? []
}

describe('контракт с OpenAPI бэкенда', () => {
  const calls = usedCalls()

  it('фронт вызывает API', () => {
    expect(calls.length).toBeGreaterThan(30)
  })

  it.each(calls)('$method $path есть в схеме ($file)', ({ method, path }) => {
    expect(schema.paths[path], `нет пути ${path}`).toBeDefined()
    expect(schema.paths[path][method], `нет метода ${method} у ${path}`).toBeDefined()
  })

  it('подписаны все статусы обращения', () => {
    expect(Object.keys(STATUS_LABELS).sort()).toEqual(enumOf('AppealStatusEnum').sort())
    expect(Object.keys(ALLOWED_TRANSITIONS).sort()).toEqual(enumOf('AppealStatusEnum').sort())
  })

  it('группы статусов для плиток покрывают все статусы без пересечений', () => {
    const grouped = [...STATUS_GROUPS.incoming, ...STATUS_GROUPS.working, ...STATUS_GROUPS.finished, 'REJECTED']
    expect(new Set(grouped).size).toBe(grouped.length)
    expect(grouped.sort()).toEqual(enumOf('AppealStatusEnum').sort())
  })

  it('подписаны все приоритеты, каналы, итоги и типы организаций', () => {
    expect(Object.keys(PRIORITY_LABELS).sort()).toEqual(enumOf('AppealPriorityEnum').sort())
    expect(Object.keys(CHANNEL_LABELS).sort()).toEqual(enumOf('ChannelTypeEnum').sort())
    expect(Object.keys(RESULT_LABELS).sort()).toEqual(enumOf('ResultTypeEnum').sort())
    expect(Object.keys(ORGANIZATION_TYPE_LABELS).sort()).toEqual(enumOf('OrganizationTypeEnum').sort())
  })
})
