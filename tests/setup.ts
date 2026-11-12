import { beforeAll, afterAll, vi } from 'vitest'

// Mock standard environment variables (dummy values; do not include real secrets)
process.env.DATABASE_URL = 'postgresql://test:test@database.example.test/app'
process.env.NEON_AUTH_BASE_URL = 'https://auth.example.test/neondb/auth'
process.env.NEON_AUTH_COOKIE_SECRET = 'test-auth-cookie-secret'.repeat(2)
process.env.MEDICAL_RECORDS_ENCRYPTION_KEY = 'test-medical-encryption-key'.repeat(2)
process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
process.env.STRIPE_SECRET_KEY = 'mock-stripe-secret-key'
process.env.TWILIO_ACCOUNT_SID = 'mock-account-sid'
process.env.TWILIO_AUTH_TOKEN = 'mock-twilio-auth-token'
process.env.TWILIO_PHONE_NUMBER = '+10000000000'
process.env.NEXT_PUBLIC_MAPBOX_TOKEN = 'mock-mapbox-token'

// Mock next/server
vi.mock('next/server', () => {
  type MockNextRequestInit = {
    method?: string
    headers?: Record<string, string>
    body?: unknown
  }
  type MockNextResponseInit = {
    status?: number
    headers?: ConstructorParameters<typeof Headers>[0]
  }

  return {
    NextRequest: class MockNextRequest {
      url: string
      method: string
      headers: Map<string, string>
      body: unknown
      nextUrl: { pathname: string; searchParams: URLSearchParams }
      cookies: { getAll: () => Array<{ name: string; value: string }> }

      constructor(url: string, init: MockNextRequestInit = {}) {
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
      json: (data: unknown, init?: MockNextResponseInit) => {
        return {
          status: init?.status || 200,
          headers: new Headers(init?.headers),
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
