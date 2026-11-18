import { createDatabaseClient } from '@/lib/postgres'

const database = createDatabaseClient()

export interface DisplacementPrediction {
  sourceRegionId: string
  predictedDisplacedCount: number
  predictionHorizonDays: number
  predictionFactors: Record<string, number>
}

interface GeopoliticalIndicators {
  conflictIntensity: number
  politicalInstability: number
  economicStress: number
  regionalTension: number
  crossBorderConflict: number
}

interface ConflictRegion {
  id: string
  name: string
  lat: number | null
  lon: number | null
}

interface DisplacementStatistics {
  inTransit: number
  arrivedToday: number
  totalTracked: number
}

// Predict displacement flows
export async function predictDisplacementFlows(): Promise<DisplacementPrediction[]> {
  try {
    const predictions: DisplacementPrediction[] = []

    // Get geopolitical indicators
    const indicators = await getGeopoliticalIndicators()

    // Analyze conflict intensity
    const conflictRegions = await identifyConflictRegions()

    // For each at-risk region, predict displacement
    for (const region of conflictRegions) {
      const prediction = await generateDisplacementPrediction(region, indicators)
      predictions.push(prediction)
    }

    // Store predictions
    for (const pred of predictions) {
      await storeDisplacementPrediction(pred)
    }

    // Trigger pre-positioning if high confidence
    for (const pred of predictions) {
      if (pred.predictionFactors.confidence > 0.8) {
        await prePositionResourcesForDisplacement(pred.sourceRegionId, pred.predictedDisplacedCount)
      }
    }

    return predictions
  } catch (error) {
    console.error('[Displacement Tracking] Prediction error:', error)
    return []
  }
}

// Get geopolitical indicators
async function getGeopoliticalIndicators(): Promise<GeopoliticalIndicators> {
  const acledApiKey = process.env.ACLED_API_KEY
  const acledEmail = process.env.ACLED_EMAIL

  if (!acledApiKey || !acledEmail) {
    throw new Error('ACLED_API_KEY or ACLED_EMAIL is missing. Geopolitical analysis requires live data sources.')
  }

  try {
    // Fetch real-time conflict data from ACLED API
    const response = await fetch(`https://api.acleddata.com/acled/read?key=${acledApiKey}&email=${acledEmail}&limit=100`)

    if (!response.ok) {
      throw new Error(`ACLED API error: ${response.statusText}`)
    }

    const responseData: unknown = await response.json()
    
    // Process conflict data into indicators (simplified logic)
    const events = responseData && typeof responseData === 'object' && 'data' in responseData && Array.isArray(responseData.data)
      ? responseData.data
      : []
    const eventCount = events.length
    const intensity = Math.min(eventCount / 100, 1.0)

    return {
      conflictIntensity: intensity,
      politicalInstability: intensity * 0.8,
      economicStress: 0.5, // Would be fetched from World Bank/IMF API
      regionalTension: intensity * 0.9,
      crossBorderConflict: intensity > 0.5 ? 0.6 : 0.2,
    }
  } catch (error) {
    console.error('[Displacement Tracking] Indicators error:', error)
    throw error
  }
}

// Identify regions at risk of displacement
async function identifyConflictRegions(): Promise<ConflictRegion[]> {
  try {
    // Get regions with active crises
    const { data: alerts, error } = await database
      .from('crisis_alerts')
      .select('location_name')
      .eq('status', 'active')
      .eq('crisis_type', 'CONFLICT')

    if (error) throw error

    const locationNames = [...new Set((alerts ?? []).map((alert) => alert.location_name))]
    if (locationNames.length === 0) return []

    const { data: regions, error: regionsError } = await database
      .from('regions')
      .select('id, name, latitude, longitude')
      .in('name', locationNames)

    if (regionsError) throw regionsError

    return (regions ?? []).map((region) => ({
      id: region.id,
      name: region.name,
      lat: region.latitude,
      lon: region.longitude,
    }))
  } catch (error) {
    console.error('[Displacement Tracking] Conflict regions error:', error)
    return []
  }
}

// Generate displacement prediction for a region
async function generateDisplacementPrediction(
  region: ConflictRegion,
  indicators: GeopoliticalIndicators,
): Promise<DisplacementPrediction> {
  // Use historical data + current indicators to predict displacement
  const { data: historicalDisplacements, error } = await database
    .from('displacement_flow_tracking')
    .select('*')
    .eq('source_region_id', region.id)
    .order('created_at', { ascending: false })
    .limit(12) // Last year

  if (error) {
    // Calculate based on indicators alone
    return {
      sourceRegionId: region.id,
      predictedDisplacedCount: Math.round(indicators.conflictIntensity * 100000),
      predictionHorizonDays: 14,
      predictionFactors: {
        conflictIntensity: indicators.conflictIntensity,
        politicalInstability: indicators.politicalInstability,
        confidence: 0.6,
      },
    }
  }

  // Analyze trend
  const recentFlows: { estimated_flow?: number | null }[] = historicalDisplacements || []
  const baselineDisplacement = recentFlows.length > 0 ? recentFlows.reduce((sum, d) => sum + (d.estimated_flow || 0), 0) / recentFlows.length : 0

  // Apply multiplier based on current indicators
  const intensityMultiplier = 1 + indicators.conflictIntensity
  const predicted = Math.round(baselineDisplacement * intensityMultiplier)

  // Calculate confidence based on data availability and indicator alignment
  const confidence = Math.min(0.5 + recentFlows.length * 0.05, 0.95)

  return {
    sourceRegionId: region.id,
    predictedDisplacedCount: predicted,
    predictionHorizonDays: 14,
    predictionFactors: {
      baselineDisplacement,
      conflictIntensity: indicators.conflictIntensity,
      politicalInstability: indicators.politicalInstability,
      intensityMultiplier,
      confidence,
    },
  }
}

// Store prediction
async function storeDisplacementPrediction(prediction: DisplacementPrediction): Promise<void> {
  try {
    // Find likely destination regions (neighboring countries, major cities)
    const destinations = await findLikelyDestinations()

    for (const destRegionId of destinations) {
      const { error } = await database.from('displacement_predictions').insert({
        source_region_id: prediction.sourceRegionId,
        destination_region_id: destRegionId,
        predicted_count: prediction.predictedDisplacedCount,
        prediction_confidence: prediction.predictionFactors.confidence,
        prediction_horizon_days: prediction.predictionHorizonDays,
        prediction_factors: prediction.predictionFactors,
        model_version: '1.0',
        forecast_date: new Date(),
      })

      if (error) throw error
    }
  } catch (error) {
    console.error('[Displacement Tracking] Storage error:', error)
  }
}

// Find likely destination regions
async function findLikelyDestinations(): Promise<string[]> {
  // In production: Use geospatial analysis + historical data
  // To determine which regions displaced people typically flee to

  // For now: Return empty array (would be populated with neighboring regions)
  return []
}

// Pre-position resources before displacement
async function prePositionResourcesForDisplacement(sourceRegionId: string, estimatedCount: number): Promise<void> {
  try {
    // Alert logistics partners
    // Calculate resource needs: water, food, shelter, medical
    const resourceNeeds = calculateResourceNeeds(estimatedCount)

    console.log(`[Displacement Tracking] Pre-positioning resources for predicted ${estimatedCount} displaced people`)
    console.log(`[Displacement Tracking] Resource needs:`, resourceNeeds)

    // In production: Call logistics APIs to move supplies

    // Get destination regions
    const { data: destinations } = await database
      .from('regions')
      .select('id, name')
      .neq('id', sourceRegionId)
      .limit(5)

    for (const dest of destinations || []) {
      console.log(`[Displacement Tracking] Pre-positioning to: ${dest.name}`)
    }
  } catch (error) {
    console.error('[Displacement Tracking] Pre-positioning error:', error)
  }
}

// Calculate resource needs based on displaced population
function calculateResourceNeeds(populationCount: number): Record<string, number> {
  // Based on Sphere Standards (humanitarian guidelines)
  return {
    water_liters_daily: populationCount * 7.5,
    food_kg_daily: populationCount * 0.6,
    shelter_units: Math.ceil(populationCount / 5),
    blankets: populationCount,
    medical_kits: Math.ceil(populationCount / 100),
    fuel_liters: Math.ceil(populationCount / 10),
  }
}

// Track actual displacement flows
export async function registerDisplacementFlow(
  userId: string,
  sourceRegionId: string,
  destinationRegionId: string,
  estimatedTravelTime: number
): Promise<string> {
  try {
    const { data, error } = await database
      .from('displacement_flow_tracking')
      .insert({
        user_id: userId,
        source_region_id: sourceRegionId,
        destination_region_id: destinationRegionId,
        estimated_travel_time_days: estimatedTravelTime,
        status: 'REGISTERED',
        created_at: new Date(),
      })
      .select()
      .single()

    if (error) throw error

    // Send pre-positioned resources alert to destination
    await notifyDestinationOfIncomingDisplaced(destinationRegionId)

    return data.id
  } catch (error) {
    console.error('[Displacement Tracking] Registration error:', error)
    throw error
  }
}

// Update displacement location
export async function updateDisplacementLocation(trackingId: string, latitude: number, longitude: number): Promise<void> {
  try {
    const { error } = await database
      .from('displacement_flow_tracking')
      .update({
        last_known_location: `${latitude},${longitude}`,
        last_location_update: new Date(),
      })
      .eq('id', trackingId)

    if (error) throw error
  } catch (error) {
    console.error('[Displacement Tracking] Location update error:', error)
  }
}

// Mark arrival
export async function markArrival(trackingId: string): Promise<void> {
  try {
    const { error } = await database
      .from('displacement_flow_tracking')
      .update({
        status: 'ARRIVED',
        updated_at: new Date(),
      })
      .eq('id', trackingId)

    if (error) throw error

    console.log(`[Displacement Tracking] Marked arrival for tracking: ${trackingId}`)
  } catch (error) {
    console.error('[Displacement Tracking] Arrival error:', error)
  }
}

// Get displacement statistics
export async function getDisplacementStats(): Promise<DisplacementStatistics | Record<string, never>> {
  try {
    const { data: inTransit } = await database
      .from('displacement_flow_tracking')
      .select('*')
      .eq('status', 'IN_TRANSIT')

    const { data: arrived } = await database
      .from('displacement_flow_tracking')
      .select('*')
      .eq('status', 'ARRIVED')

    return {
      inTransit: inTransit?.length || 0,
      arrivedToday: arrived?.filter((a) => new Date(a.updated_at).toDateString() === new Date().toDateString()).length || 0,
      totalTracked: (inTransit?.length || 0) + (arrived?.length || 0),
    }
  } catch (error) {
    console.error('[Displacement Tracking] Stats error:', error)
    return {}
  }
}

async function notifyDestinationOfIncomingDisplaced(destinationRegionId: string): Promise<void> {
  console.log(`[Displacement Tracking] Notifying destination region: ${destinationRegionId}`)
}
