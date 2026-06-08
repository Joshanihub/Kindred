import { describe, it, expect, vi } from 'vitest'
import { CircuitBreaker } from '@/lib/circuit-breaker'

// Re-export the class for testability
describe('CircuitBreaker Unit Tests', () => {
  it('should start CLOSED and execute successfully', async () => {
    const cb = new CircuitBreaker({ name: 'test', failureThreshold: 3, resetTimeoutMs: 1000 })
    expect(cb.state).toBe('CLOSED')

    const result = await cb.execute(async () => 'ok')
    expect(result).toBe('ok')
    expect(cb.failureCount).toBe(0)
  })

  it('should count failures and open after threshold', async () => {
    const cb = new CircuitBreaker({ name: 'test-trip', failureThreshold: 2, resetTimeoutMs: 5000 })

    const failingAction = async () => { throw new Error('fail') }
    const fallback = async () => 'fallback'

    await cb.execute(failingAction, fallback) // fail 1
    expect(cb.state).toBe('CLOSED')
    expect(cb.failureCount).toBe(1)

    await cb.execute(failingAction, fallback) // fail 2 → trips open
    expect(cb.state).toBe('OPEN')
  })

  it('should use fallback when circuit is OPEN', async () => {
    const cb = new CircuitBreaker({ name: 'test-open', failureThreshold: 1, resetTimeoutMs: 60000 })

    await cb.execute(async () => { throw new Error('initial fail') }, async () => 'fb')
    expect(cb.state).toBe('OPEN')

    const result = await cb.execute(
      async () => { throw new Error('should not run') },
      async () => 'served from fallback'
    )
    expect(result).toBe('served from fallback')
  })

  it('should throw when circuit is OPEN and no fallback', async () => {
    const cb = new CircuitBreaker({ name: 'test-throw', failureThreshold: 1, resetTimeoutMs: 60000 })
    await cb.execute(async () => { throw new Error('trip') }, async () => 'fb')

    await expect(cb.execute(async () => 'x')).rejects.toThrow('CircuitBreaker test-throw is OPEN')
  })

  it('should transition to HALF_OPEN after resetTimeout', async () => {
    const cb = new CircuitBreaker({ name: 'test-halfopen', failureThreshold: 1, resetTimeoutMs: 1 })
    await cb.execute(async () => { throw new Error('trip') }, async () => 'fb')
    expect(cb.state).toBe('OPEN')

    await new Promise(r => setTimeout(r, 10)) // Wait for cooldown
    const result = await cb.execute(async () => 'recovered')
    expect(result).toBe('recovered')
    expect(cb.state).toBe('CLOSED')
  })
})
