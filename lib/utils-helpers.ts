/**
 * Format a large number with commas
 */
export function formatNumber(num: number): string {
  return num.toLocaleString('en-US')
}

/**
 * Format currency (assumes amount is in cents)
 */
export function formatCurrency(cents: number, currency = 'USD'): string {
  const formatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
  })
  return formatter.format(cents / 100)
}

/**
 * Calculate progress percentage
 */
export function calculateProgress(current: number, goal: number): number {
  if (goal === 0) return 0
  return Math.min(Math.round((current / goal) * 100), 100)
}

/**
 * Generate a slug from text
 */
export function generateSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim()
}

/**
 * Truncate text to a maximum length
 */
export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text
  return text.substring(0, maxLength) + '...'
}

/**
 * Validate email address
 */
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(email)
}

/**
 * Parse search query into filters
 */
export function parseSearchQuery(query: string): {
  term: string
  filters: Record<string, string>
} {
  const parts = query.split(' ')
  const filters: Record<string, string> = {}
  let term = ''

  for (const part of parts) {
    if (part.includes(':')) {
      const [key, value] = part.split(':')
      filters[key] = value
    } else {
      term += part + ' '
    }
  }

  return { term: term.trim(), filters }
}

/**
 * Get user initials from name
 */
export function getInitials(name: string): string {
  return name
    .split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .substring(0, 2)
}

/**
 * Calculate days remaining until date
 */
export function daysRemaining(date: Date | string): number {
  const endDate = new Date(date)
  const now = new Date()
  const diff = endDate.getTime() - now.getTime()
  return Math.ceil(diff / (1000 * 60 * 60 * 24))
}

/**
 * Check if date is in the past
 */
export function isPast(date: Date | string): boolean {
  return new Date(date) < new Date()
}

/**
 * Check if date is in the future
 */
export function isFuture(date: Date | string): boolean {
  return new Date(date) > new Date()
}

/**
 * Create a debounced function
 */
export function debounce<Args extends unknown[], Result>(
  func: (...args: Args) => Result,
  wait: number
): (...args: Args) => void {
  let timeout: ReturnType<typeof setTimeout> | null = null

  return function executedFunction(...args: Args) {
    const later = () => {
      if (timeout !== null) clearTimeout(timeout)
      func(...args)
    }

    if (timeout !== null) clearTimeout(timeout)
    timeout = setTimeout(later, wait)
  }
}

/**
 * Create a throttled function
 */
export function throttle<Args extends unknown[], Result>(
  func: (...args: Args) => Result,
  limit: number
): (...args: Args) => void {
  let inThrottle: boolean

  return function executedFunction(...args: Args) {
    if (!inThrottle) {
      func(...args)
      inThrottle = true
      setTimeout(() => (inThrottle = false), limit)
    }
  }
}
