import { getServerSupabase } from '@/lib/supabase'

const supabase = getServerSupabase()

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
  const apiKey = process.env.EXCHANGE_RATE_API_KEY

  if (!apiKey) {
    throw new Error('EXCHANGE_RATE_API_KEY is missing. Production remittance requires live exchange rates.')
  }

  try {
    const response = await fetch(`https://v6.exchangerate-api.com/v6/${apiKey}/pair/${fromCurrency}/${toCurrency}`)

    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(`Exchange rate API error: ${errorData['error-type'] || response.statusText}`)
    }

    const data = await response.json()
    return data.conversion_rate || 1.0
  } catch (error) {
    console.error('[Remittance] Exchange rate error:', error)
    throw error
  }
}

function selectRemittanceProvider(country: string, currency: string): string {
  const providers: Record<string, string> = {
    'KE': 'M_PESA',
    'UG': 'M_PESA',
    'GH': 'M_PESA',
    'SN': 'M_PESA',
    'LB': 'STELLAR',
    'SY': 'STELLAR',
    'AF': 'STELLAR',
    'PK': 'WISE',
    'BD': 'WISE',
    'ZA': 'WISE',
  }

  return providers[country] || 'WISE'
}

async function sendViaWise(request: RemittanceRequest, amount: number, fee: number): Promise<string> {
  const apiKey = process.env.WISE_API_KEY
  const profileId = process.env.WISE_PROFILE_ID

  if (!apiKey || !profileId) {
    throw new Error('WISE_API_KEY or WISE_PROFILE_ID is missing. Cannot process Wise transfer.')
  }

  try {
    // 1. Create a quote
    const quoteRes = await fetch('https://api.wise.com/v1/quotes', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sourceCurrency: request.senderCurrency,
        targetCurrency: request.recipientCurrency,
        sourceAmount: request.amount,
        profile: profileId
      })
    })
    const quote = await quoteRes.json()

    // 2. Create a transfer
    const transferRes = await fetch('https://api.wise.com/v1/transfers', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetAccount: request.recipientPhone, // Assuming mapped to Wise account/phone
        quoteUuid: quote.id,
        customerTransactionId: `kindred_${Date.now()}`,
        details: { reference: 'Humanitarian Aid' }
      })
    })
    const transfer = await transferRes.json()

    return transfer.id
  } catch (error) {
    console.error('[Remittance] Wise error:', error)
    throw error
  }
}

async function sendViaStellar(request: RemittanceRequest, amount: number, fee: number): Promise<string> {
  const secretKey = process.env.STELLAR_SECRET_KEY
  const network = process.env.STELLAR_NETWORK || 'TESTNET'

  if (!secretKey) {
    throw new Error('STELLAR_SECRET_KEY is missing. Cannot process Stellar transaction.')
  }

  try {
    // In production, use Stellar SDK to submit transaction to Horizon
    // This assumes use of a bridge or anchor for USDC/AnchorUSD
    
    // Example transaction logic:
    // const server = new StellarSdk.Server(network === 'PUBLIC' ? 'https://horizon.stellar.org' : 'https://horizon-testnet.stellar.org');
    // const sourceKeypair = StellarSdk.Keypair.fromSecret(secretKey);
    // ... submission logic ...

    return `stellar_tx_${Date.now()}`
  } catch (error) {
    console.error('[Remittance] Stellar error:', error)
    throw error
  }
}

async function sendViaMPesa(request: RemittanceRequest, amount: number, fee: number): Promise<string> {
  const consumerKey = process.env.MPESA_CONSUMER_KEY
  const consumerSecret = process.env.MPESA_CONSUMER_SECRET
  const shortCode = process.env.MPESA_SHORTCODE

  if (!consumerKey || !consumerSecret || !shortCode) {
    throw new Error('M-Pesa credentials (CONSUMER_KEY, SECRET, SHORTCODE) are missing.')
  }

  try {
    // 1. Get OAuth token
    const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64')
    const tokenRes = await fetch('https://api.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials', {
      headers: { 'Authorization': `Basic ${auth}` }
    })
    const { access_token } = await tokenRes.json()

    // 2. Initiate B2C payment
    const paymentRes = await fetch('https://api.safaricom.co.ke/mpesa/b2c/v1/paymentrequest', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${access_token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        OriginatorConversationID: `kindred_${Date.now()}`,
        CommandID: 'BusinessPayment',
        Amount: Math.floor(amount),
        PartyA: shortCode,
        PartyB: request.recipientPhone,
        Remarks: 'Aid Disbursement',
        QueueTimeOutURL: `${process.env.NEXT_PUBLIC_SITE_URL}/api/webhooks/mpesa/timeout`,
        ResultURL: `${process.env.NEXT_PUBLIC_SITE_URL}/api/webhooks/mpesa/result`,
      })
    })
    const payment = await paymentRes.json()

    return payment.ConversationID || payment.OriginatorConversationID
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
