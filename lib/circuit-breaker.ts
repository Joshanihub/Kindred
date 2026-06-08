// A simple memory-backed circuit breaker
export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN'

export interface CircuitBreakerOptions {
  failureThreshold?: number
  resetTimeoutMs?: number
  name?: string
}

export class CircuitBreaker {
  public state: CircuitState = 'CLOSED'
  public failureCount = 0
  public nextAttemptAt: number | null = null
  
  private failureThreshold: number
  private resetTimeoutMs: number
  public name: string

  constructor(options: CircuitBreakerOptions = {}) {
    this.failureThreshold = options.failureThreshold || 3
    this.resetTimeoutMs = options.resetTimeoutMs || 30000 // 30s
    this.name = options.name || 'unnamed-circuit'
  }

  async execute<T>(action: () => Promise<T>, fallback?: () => Promise<T>): Promise<T> {
    if (this.state === 'OPEN') {
      if (this.nextAttemptAt && Date.now() > this.nextAttemptAt) {
        this.state = 'HALF_OPEN'
      } else {
        if (fallback) {
          console.warn(`[CircuitBreaker:${this.name}] Circuit OPEN, using fallback.`)
          return fallback()
        }
        throw new Error(`CircuitBreaker ${this.name} is OPEN`)
      }
    }

    try {
      const result = await action()
      this.onSuccess()
      return result
    } catch (error) {
      this.onFailure()
      if (fallback) {
        console.warn(`[CircuitBreaker:${this.name}] Action failed, using fallback. Error:`, error)
        return fallback()
      }
      throw error
    }
  }

  private onSuccess() {
    this.failureCount = 0
    this.state = 'CLOSED'
    this.nextAttemptAt = null
  }

  private onFailure() {
    this.failureCount++
    if (this.failureCount >= this.failureThreshold) {
      this.state = 'OPEN'
      this.nextAttemptAt = Date.now() + this.resetTimeoutMs
      console.error(`[CircuitBreaker:${this.name}] Circuit tripped OPEN! Will reset in ${this.resetTimeoutMs}ms`)
    }
  }
}

export const circuitBreakers = {
  stripe: new CircuitBreaker({ name: 'Stripe', failureThreshold: 3, resetTimeoutMs: 60000 }),
  twilio: new CircuitBreaker({ name: 'Twilio', failureThreshold: 5, resetTimeoutMs: 30000 }),
  mapbox: new CircuitBreaker({ name: 'Mapbox', failureThreshold: 5, resetTimeoutMs: 15000 }),
  gdacs: new CircuitBreaker({ name: 'GDACS', failureThreshold: 3, resetTimeoutMs: 300000 }),
}
