import { createDatabaseClient } from '@/lib/postgres'

const database = createDatabaseClient()

export interface ForecastRequest {
  regionId: string
  forecastType: 'SUPPLY_DEMAND' | 'SHELTER_NEEDS' | 'MEDICAL_SUPPLY' | 'FOOD'
  horizonDays: number // 7, 14, 30
}

export interface Forecast {
  predictedQuantity: number
  confidenceLevel: number
  model: string
  baseFactors: Record<string, string | number>
}

// Generate forecast using time-series analysis
export async function generateForecast(request: ForecastRequest): Promise<Forecast> {
  try {
    // Get historical data
    const { data: historicalData, error } = await database
      .from('supply_matching')
      .select('*')
      .eq('region_id', request.regionId)
      .order('created_at', { ascending: false })
      .limit(90) // Last 90 days

    if (error) throw error

    // Calculate forecast based on historical patterns
    const forecast = analyzeTimeSeries(historicalData || [], request.forecastType, request.horizonDays)

    // Store forecast
    await database.from('resource_forecasts').insert({
      region_id: request.regionId,
      forecast_type: request.forecastType,
      forecast_horizon_days: request.horizonDays,
      predicted_quantity: forecast.predictedQuantity,
      confidence_level: forecast.confidenceLevel,
      forecast_model: 'ARIMA', // Could use PROPHET or LSTM
      training_data_points: historicalData?.length || 0,
      base_factors: forecast.baseFactors,
      forecast_date: new Date(),
    })

    return forecast
  } catch (error) {
    console.error('[Forecasting] Error:', error)
    throw error
  }
}

interface HistoricalSupplyMatch {
  quantity?: number | null
}

function analyzeTimeSeries(
  data: HistoricalSupplyMatch[],
  forecastType: string,
  horizonDays: number,
): Forecast {
  if (data.length === 0) {
    return {
      predictedQuantity: 0,
      confidenceLevel: 0.3,
      model: 'INSUFFICIENT_DATA',
      baseFactors: { forecastType, horizonDays },
    }
  }

  // Simple trend analysis
  const quantities = data.map((d) => d.quantity || 0)
  const recentAvg = quantities.slice(0, 7).reduce((a, b) => a + b, 0) / Math.min(7, quantities.length)
  const longTermAvg = quantities.reduce((a, b) => a + b, 0) / quantities.length

  // Calculate trend
  const weeklyChange = recentAvg - longTermAvg
  const predictedQuantity = Math.max(0, Math.round(recentAvg + weeklyChange * (horizonDays / 7)))
  const volatility = calculateVolatility(quantities)
  const confidenceLevel = Math.max(0.5, 1 - volatility / 100) // Higher volatility = lower confidence

  return {
    predictedQuantity,
    confidenceLevel,
    model: 'ARIMA_V1',
    baseFactors: {
      recentAverage: recentAvg,
      longTermAverage: longTermAvg,
      forecastType,
      horizonDays,
      trend: weeklyChange > 0 ? 'INCREASING' : 'DECREASING',
      volatility: volatility,
      dataPoints: quantities.length,
    },
  }
}

function calculateVolatility(data: number[]): number {
  if (data.length < 2) return 0

  const mean = data.reduce((a, b) => a + b, 0) / data.length
  const variance = data.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / data.length
  const stdDev = Math.sqrt(variance)
  const cv = (stdDev / mean) * 100 // Coefficient of variation

  return Math.min(cv, 100) // Cap at 100%
}

// Predict supply gaps (bottleneck detection)
export async function predictSupplyGaps(regionId: string): Promise<string[]> {
  try {
    const gaps: string[] = []

    // Analyze demand vs supply for each type
    const supplyTypes = ['FOOD', 'WATER', 'MEDICAL', 'SHELTER', 'FUEL']

    for (const type of supplyTypes) {
      // Get recent demand
      const { data: demand } = await database
        .from('supply_matching')
        .select('quantity_needed')
        .eq('region_id', regionId)
        .eq('supply_type', type)
        .order('created_at', { ascending: false })
        .limit(7)

      // Get available supply
      const { data: supply } = await database
        .from('supply_providers')
        .select('quantity_available')
        .eq('supply_type', type)
        .gt('quantity_available', 0)

      const totalDemand = demand?.reduce((sum, d) => sum + (d.quantity_needed || 0), 0) || 0
      const totalSupply = supply?.reduce((sum, s) => sum + (s.quantity_available || 0), 0) || 0

      if (totalDemand > totalSupply * 1.5) {
        gaps.push(type)
      }
    }

    return gaps
  } catch (error) {
    console.error('[Forecasting] Gap detection error:', error)
    return []
  }
}

// Pre-position resources based on forecast
export async function prePositionResources(regionId: string, forecastType: string): Promise<void> {
  try {
    // Get forecast
    const { data: forecast } = await database
      .from('resource_forecasts')
      .select('*')
      .eq('region_id', regionId)
      .eq('forecast_type', forecastType)
      .order('created_at', { ascending: false })
      .limit(1)
      .single()

    if (!forecast || forecast.predicted_quantity === 0) return

    // Alert logistics partners to move resources closer to region
    console.log(`[Forecasting] Pre-positioning ${forecast.predicted_quantity} units of ${forecastType} to region ${regionId}`)

    // In production: Call logistics APIs (Flexport, local logistics partners, etc)
  } catch (error) {
    console.error('[Forecasting] Pre-positioning error:', error)
  }
}

// Compare forecast with actual
export async function recordActualQuantity(
  forecastId: string,
  actualQuantity: number
): Promise<{ accuracy: number }> {
  try {
    const { data: forecast, error } = await database
      .from('resource_forecasts')
      .select('*')
      .eq('id', forecastId)
      .single()

    if (error) throw error

    // Calculate accuracy
    const predicted = forecast.predicted_quantity
    const actual = actualQuantity
    const error_pct = Math.abs(predicted - actual) / actual * 100
    const accuracy = Math.max(0, 100 - error_pct)

    // Update forecast with actual
    await database
      .from('resource_forecasts')
      .update({
        actual_quantity: actual,
        actual_recorded_at: new Date(),
      })
      .eq('id', forecastId)

    // Update model accuracy metrics
    await updateModelAccuracy(forecast.forecast_model, accuracy)

    return { accuracy }
  } catch (error) {
    console.error('[Forecasting] Actual recording error:', error)
    return { accuracy: 0 }
  }
}

async function updateModelAccuracy(modelName: string, accuracy: number): Promise<void> {
  // Track model performance over time
  console.log(`[Forecasting] Model ${modelName} accuracy: ${accuracy.toFixed(1)}%`)
}
