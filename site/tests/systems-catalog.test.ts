import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EXAMPLE_ENTRY, SYSTEMS_CATALOG, publicLink, publishedByCategory, type SystemEntry } from '../src/data/systems-catalog.ts'

const base: SystemEntry = { ...EXAMPLE_ENTRY, status: 'published', linkApproved: true }

test('published items land in their own category, sorted by order', () => {
  const g = publishedByCategory([
    { ...base, id: 'b', category: 'crm', order: 2, name: 'ב' },
    { ...base, id: 'a', category: 'crm', order: 1, name: 'א' },
    { ...base, id: 's', category: 'site-admin', order: 1 },
  ])
  assert.deepEqual(g.crm.map((s) => s.id), ['a', 'b'])
  assert.deepEqual(g['site-admin'].map((s) => s.id), ['s'])
})

test('drafts and incomplete items are hidden', () => {
  const g = publishedByCategory([
    { ...base, id: 'draft', status: 'draft' },
    { ...base, id: 'noname', name: '  ' },
    { ...base, id: 'nocover', cover: '' },
  ])
  assert.equal(g.crm.length + g['site-admin'].length, 0)
})

test('links show only when approved and public', () => {
  assert.equal(publicLink({ ...base, linkApproved: false }), null)
  assert.equal(publicLink({ ...base, link: { href: 'http://insecure.example', label: 'x', kind: 'site' } }), null)
  assert.equal(publicLink({ ...base, link: { href: 'javascript:alert(1)', label: 'x', kind: 'site' } }), null)
  assert.equal(publicLink({ ...base, link: { href: '/demo', label: 'x', kind: 'demo' } })?.href, '/demo')
})

test('shipped catalog: unique ids, demo entries are flagged, covers exist', async () => {
  const { existsSync } = await import('node:fs')
  const ids = SYSTEMS_CATALOG.map((s) => s.id)
  assert.equal(new Set(ids).size, ids.length)
  for (const s of SYSTEMS_CATALOG) {
    assert.match(s.id, /^[a-z0-9-]+$/)
    if (s.status === 'published') assert.ok(existsSync(new URL(`../public${s.cover}`, import.meta.url)), `missing cover ${s.cover}`)
  }
  assert.ok(SYSTEMS_CATALOG.some((s) => s.demo))
})
