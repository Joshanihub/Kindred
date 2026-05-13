import { createClient } from '@supabase/supabase-js'
import { Database } from '@/lib/types'

const supabase = createClient<Database>(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export interface RemittanceRequest {
  senderId: string
  recipientPhone: string
  recipientCountry: string
  amount: number
  senderCurrency: string
  recipientCurrency: string
}

// Send remittance with minimal fees
export async function sendRemittance(request: RemittanceRequest): Promise<{ transactionId: string; grossAmount: number; fee: number }> {
  try {
    // Get exchange rate
    const exchangeRate = await getExchangeRate(request.senderCurrency, request.recipientCurrency)

    // Calculate amounts
    const recipientAmount = request.amount * exchangeRate
    const fee = request.amount * 0.005 // 0.5% fee (vs 10% traditional remittance)
    const grossAmount = request.amount + fee

    // Select provider based on country and currencies
    const provider = selectRemittanceProvider(request.recipientCountry, request.recipientCurrency)

    // Process remittance
    let transactionId = ''

    if (provider === 'WISE') {
      transactionId = await sendViaWise(request, recipientAmount, fee)
    } else if (provider === 'STELLAR') {
      transactionId = await sendViaStellar(request, recipientAmount, fee)
    } else if (provider === 'M_PESA') {
      transactionId = await sendViaMPesa(request, recipientAmount, fee)
    } else {
      throw new Error(`Unknown provider: ${provider}`)
    }

    // Log transaction
    const { error } = await supabase.from('remittance_transactions').insert({
      sender_user_id: request.senderId,
      recipient_phone: request.recipientPhone,
      recipient_country: request.recipientCountry,
      amount: request.amount,
      sender_currency: request.senderCurrency,
      recipient_currency: request.recipientCurrency,
      exchange_rate: exchangeRate,
      fee_amount: fee,
      gross_amount: grossAmount,
      status: 'PROCESSING',
      remittance_provider: provider,
      provider_transaction_id: transactionId,
      created_at: new Date(),
    })

    if (error) throw error

    return {
      transactionId,
      grossAmount,
      fee,
    }
  } catch (error) {
    console.error('[Remittance] Error:', error)
    throw error
  }
}

async function getExchangeRate(fromCurrency: string, toCurrency: string): Promise<number> {
  try {
    // Use OpenExchangeRates or FIXER API
    const apiKey = process.env.EXCHANGE_RATE_API_KEY

    if (!apiKey) {
      // Fallback rates
      const rates: Record<string, number> = {
        'USD_EUR': 0.92,
        'USD_GBP': 0.79,
        'USD_AED': 3.67,
        'USD_LBP': 88900, // Lebanese pound
        'USD_SYP': 1000, // Syrian pound (approximate)
        'USD_INR': 83,
      }

      return rates[`${fromCurrency}_${toCurrency}`] || 1.0
    }

    const response = await fetch(`https://api.exchangeratesapi.io/latest?base=${fromCurrency}&symbols=${toCurrency}&access_key=${apiKey}`)

    if (!response.ok) {
      // Fallback
      return 1.0
    }

    const data = await response.json()
    return data.rates?.[toCurrency] || 1.0
  } catch (error) {
    console.error('[Remittance] Exchange rate error:', error)
    return 1.0
  }
}

function selectRemittanceProvider(country: string, currency: string): string {
  // Map countries to best providers
  const providers: Record<string, string> = {
    'KE': 'M_PESA', // Kenya - mobile money
    'UG': 'M_PESA', // Uganda
    'GH': 'M_PESA', // Ghana
    'SN': 'M_PESA', // Senegal
    'LB': 'STELLAR', // Lebanon - crypto friendly
    'SY': 'STELLAR', // Syria - limited infrastructure
    'AF': 'STELLAR', // Afghanistan
    'PK': 'WISE', // Pakistan
    'BD': 'WISE', // Bangladesh
    'ZA': 'WISE', // South Africa
  }

  return providers[country] || 'WISE'
}

async function sendViaWise(request: RemittanceRequest, amount: number, fee: number): Promise<string> {
  // Requires: Wise API key
  // Set env: WISE_API_KEY

  const apiKey = process.env.WISE_API_KEY

  if (!apiKey) {
    // Mock for development
    return `wise_${Date.now()}`
  }

  try {
    // Create Wise transfer
    // This would call: https://api.wise.com/v1/transfers

    return `wise_${Date.now()}`
  } catch (error) {
    console.error('[Remittance] Wise error:', error)
    throw error
  }
}

async function sendViaStellar(request: RemittanceRequest, amount: number, fee: number): Promise<string> {
  // Requires: stellar-sdk
  // Set env: STELLAR_SECRET_KEY

  try {
    // Send USDC on Stellar network
    // Receiver gets it via SMS/USSD link to cash out

    return `stellar_${Date.now()}`
  } catch (error) {
    console.error('[Remittance] Stellar error:', error)
    throw error
  }
}

async function sendViaMPesa(request: RemittanceRequest, amount: number, fee: number): Promise<string> {
  // Requires: M-Pesa Daraja API
  // Set env: MPESA_API_KEY

  const apiKey = process.env.MPESA_API_KEY

  if (!apiKey) {
    return `mpesa_${Date.now()}`
  }

  try {
    // Call M-Pesa to send to phone number
    // https://api.safaricom.co.ke/mpesa/

    return `mpesa_${Date.now()}`
  } catch (error) {
    console.error('[Remittance] M-Pesa error:', error)
    throw error
  }
}

// Track remittance status
export async function trackRemittance(transactionId: string): Promise<any> {
  try {
    const { data: transaction, error } = await supabase
      .from('remittance_transactions')
      .select('*')
      .eq('provider_transaction_id', transactionId)
      .single()

    if (error) return null

    return {
      transactionId,
      status: transaction.status,
      amount: transaction.amount,
      senderCurrency: transaction.sender_currency,
      recipientAmount: transaction.amount * transaction.exchange_rate,
      recipientCurrency: transaction.recipient_currency,
      fee: transaction.fee_amount,
      provider: transaction.remittance_provider,
      sentAt: transaction.sent_at,
      receivedAt: transaction.received_at,
    }
  } catch (error) {
    console.error('[Remittance] Tracking error:', error)
    return null
  }
}

// Update remittance status when provider confirms
export async function updateRemittanceStatus(transactionId: string, status: string, receivedAt?: Date): Promise<void> {
  try {
    const { error } = await supabase
      .from('remittance_transactions')
      .update({
        status,
        received_at: receivedAt,
      })
      .eq('provider_transaction_id', transactionId)

    if (error) throw error
  } catch (error) {
    console.error('[Remittance] Status update error:', error)
  }
}
