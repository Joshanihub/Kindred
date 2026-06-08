import { beforeAll, afterAll, vi } from 'vitest'

// Mock standard environment variables
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://mock.supabase.co'
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'mock-anon-key'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'mock-service-role'
process.env.STRIPE_SECRET_KEY = 'sk_test_mock'
process.env.TWILIO_ACCOUNT_SID = 'ACmock'
process.env.TWILIO_AUTH_TOKEN = 'mocktoken'
process.env.TWILIO_PHONE_NUMBER = '+1234567890'
process.env.NEXT_PUBLIC_MAPBOX_TOKEN = 'pk.mock'

// Mock next/server
vi.mock('next/server', () => {
  return {
    NextRequest: class MockNextRequest {
      url: string
      method: string
      headers: Map<string, string>
      body: any
      nextUrl: { pathname: string; searchParams: URLSearchParams }
      cookies: { getAll: () => any[] }

      constructor(url: string, init: any = {}) {
        this.url = url
        this.method = init.method || 'GET'
        this.headers = new Map(Object.entries(init.headers || {}))
        this.body = init.body
        this.cookies = { getAll: () => [] }
        const parsedUrl = new URL(url.startsWith('http') ? url : `http://localhost${url}`)
        this.nextUrl = {
          pathname: parsedUrl.pathname,
          searchParams: parsedUrl.searchParams,
        }
      }

      async json() {
        return typeof this.body === 'string' ? JSON.parse(this.body) : this.body
      }
    },
    NextResponse: {
      json: (data: any, init?: any) => {
        return {
          status: init?.status || 200,
          json: async () => data,
        }
      },
    },
  }
})

// Mock Inngest Client
vi.mock('@/inngest/client', () => ({
  inngest: {
    send: vi.fn().mockResolvedValue({ id: 'mock-job-id' }),
    createFunction: vi.fn(),
  }
}))

beforeAll(() => {
  console.log('Test setup initialized')
})

afterAll(() => {
  vi.clearAllMocks()
})
