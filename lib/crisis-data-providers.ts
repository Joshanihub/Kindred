import { z } from 'zod'

export type ExternalCrisisAlert = {
  id: string
  title: string
  description: string
  crisis_type: string
  severity_level: 'low' | 'medium' | 'high' | 'critical'
  location_name: string
  source_name: string
  source_url: string
  published_at: string | null
}

const reliefWebResponseSchema = z.object({
  data: z.array(z.object({
    id: z.union([z.string(), z.number()]),
    fields: z.object({
      title: z.string(),
      body: z.string().nullable().optional(),
      url: z.string(),
      date: z.object({ created: z.string().nullable().optional() }).optional(),
      country: z.array(z.object({ name: z.string() })).optional(),
      disaster_type: z.array(z.object({ name: z.string() })).optional(),
    }).passthrough(),
  })),
})

export async function fetchReliefWebCrises(limit = 20): Promise<ExternalCrisisAlert[]> {
  const appname = process.env.RELIEFWEB_APPNAME || 'accord'
  const url = new URL('https://api.reliefweb.int/v1/reports')
  url.searchParams.set('appname', appname)
  url.searchParams.set('limit', String(limit))
  url.searchParams.set('profile', 'list')
  url.searchParams.set('preset', 'latest')
  url.searchParams.set('fields[include][]', 'title')
  url.searchParams.set('fields[include][]', 'body')
  url.searchParams.set('fields[include][]', 'url')
  url.searchParams.set('fields[include][]', 'date.created')
  url.searchParams.set('fields[include][]', 'country.name')
  url.searchParams.set('fields[include][]', 'disaster_type.name')

  const response = await fetch(url, { cache: 'no-store' })
  if (!response.ok) throw new Error(`ReliefWeb request failed: ${response.status}`)

  const payload = reliefWebResponseSchema.parse(await response.json())

  return payload.data.map((item) => {
    const fields = item.fields
    return {
      id: `reliefweb:${item.id}`,
      title: fields.title,
      description: stripHtml(fields.body || '').slice(0, 1000),
      crisis_type: fields.disaster_type?.[0]?.name || 'humanitarian',
      severity_level: 'medium',
      location_name: fields.country?.[0]?.name || 'Global',
      source_name: 'ReliefWeb',
      source_url: fields.url,
      published_at: fields.date?.created || null,
    }
  })
}

export async function fetchGdacsCrises(limit = 20): Promise<ExternalCrisisAlert[]> {
  const rssUrl = process.env.GDACS_RSS_URL || 'https://www.gdacs.org/xml/rss.xml'
  const response = await fetch(rssUrl, { cache: 'no-store' })
  if (!response.ok) throw new Error(`GDACS request failed: ${response.status}`)

  const xml = await response.text()
  const items = xml.match(/<item>[\s\S]*?<\/item>/g) || []

  return items.slice(0, limit).map((item, index) => {
    const title = decodeXml(readXml(item, 'title') || 'GDACS alert')
    const description = stripHtml(decodeXml(readXml(item, 'description') || '')).slice(0, 1000)
    const link = decodeXml(readXml(item, 'link') || 'https://www.gdacs.org/')
    const pubDate = readXml(item, 'pubDate')

    return {
      id: `gdacs:${index}:${link}`,
      title,
      description,
      crisis_type: inferCrisisType(title),
      severity_level: inferSeverity(title + ' ' + description),
      location_name: inferLocation(title),
      source_name: 'GDACS',
      source_url: link,
      published_at: pubDate ? new Date(pubDate).toISOString() : null,
    }
  })
}

function readXml(xml: string, tag: string) {
  return xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'))?.[1]
}

function decodeXml(value: string) {
  return value
    .replace(/<!\[CDATA\[/g, '')
    .replace(/\]\]>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
}

function stripHtml(value: string) {
  return value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
}

function inferCrisisType(text: string) {
  const lower = text.toLowerCase()
  if (lower.includes('earthquake')) return 'earthquake'
  if (lower.includes('flood')) return 'flood'
  if (lower.includes('cyclone') || lower.includes('storm')) return 'storm'
  if (lower.includes('volcano')) return 'volcano'
  return 'disaster'
}

function inferSeverity(text: string): ExternalCrisisAlert['severity_level'] {
  const lower = text.toLowerCase()
  if (lower.includes('red') || lower.includes('critical')) return 'critical'
  if (lower.includes('orange') || lower.includes('severe')) return 'high'
  if (lower.includes('green')) return 'low'
  return 'medium'
}

function inferLocation(title: string) {
  const parts = title.split(' - ')
  return parts.length > 1 ? parts[parts.length - 1].trim() : 'Global'
}
