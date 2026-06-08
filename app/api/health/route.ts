import { NextResponse } from 'next/server'
import { circuitBreakers } from '@/lib/circuit-breaker'

export async function GET() {
  const status = {
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    circuitBreakers: {
      stripe: {
        state: circuitBreakers.stripe.state,
        failures: circuitBreakers.stripe.failureCount,
      },
      twilio: {
        state: circuitBreakers.twilio.state,
        failures: circuitBreakers.twilio.failureCount,
      },
      mapbox: {
        state: circuitBreakers.mapbox.state,
        failures: circuitBreakers.mapbox.failureCount,
      },
      gdacs: {
        state: circuitBreakers.gdacs.state,
        failures: circuitBreakers.gdacs.failureCount,
      },
    }
  }

  const isHealthy = Object.values(status.circuitBreakers).every(cb => cb.state === 'CLOSED')

  return NextResponse.json(status, {
    status: isHealthy ? 200 : 207 // 207 Multi-Status if partially degraded
  })
}
