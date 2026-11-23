import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'

const contactPagePath = new URL('../../app/[locale]/contact/page.tsx', import.meta.url)
const contactRoutePath = new URL('../../app/api/contact/route.ts', import.meta.url)

describe('Contact implementation', () => {
  it('submits to a real Contact API without fake timers', async () => {
    const source = await readFile(contactPagePath, 'utf8')

    expect(source).toContain("fetch('/api/contact'")
    expect(source).not.toContain('setTimeout')
  })

  it('stores contact messages and supports optional Resend delivery', async () => {
    const source = await readFile(contactRoutePath, 'utf8')

    expect(source).toContain('INSERT INTO public.contact_messages')
    expect(source).toContain('https://api.resend.com/emails')
  })
})
