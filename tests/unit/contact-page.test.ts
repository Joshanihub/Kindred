import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'

const contactPagePath = new URL('../../app/[locale]/contact/page.tsx', import.meta.url)

describe('Contact page', () => {
  it('does not fake email submission or success', async () => {
    const source = await readFile(contactPagePath, 'utf8')

    expect(source).not.toContain('setTimeout')
    expect(source).not.toContain('isSent')
    expect(source).not.toContain('<form')
    expect(source).not.toContain('success_title')
  })
})
