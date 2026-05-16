import { getServerSupabase } from '@/lib/supabase'

const supabase = getServerSupabase()

export interface VoiceCommand {
  audioData?: Blob | ArrayBuffer
  text?: string
  language: string
  userId: string
}

export interface VoiceResponse {
  text: string
  audioUrl?: string
  intent: string
  confidence: number
  suggestions?: string[]
}

// Speech-to-Text (Transcription)
export async function transcribeAudio(audioBlob: Blob, language: string = 'en'): Promise<string> {
  try {
    const provider = process.env.SPEECH_TO_TEXT_PROVIDER || 'GOOGLE_CLOUD'

    if (provider === 'GOOGLE_CLOUD') {
      return await googleCloudTranscribe(audioBlob, language)
    } else if (provider === 'AZURE') {
      return await azureSpeechTranscribe(audioBlob, language)
    } else if (provider === 'AWS') {
      return await awsTranscribe(audioBlob, language)
    } else {
      throw new Error(`Unknown provider: ${provider}`)
    }
  } catch (error) {
    console.error('[Voice] Transcription error:', error)
    throw error
  }
}

async function googleCloudTranscribe(audioBlob: Blob, language: string): Promise<string> {
  // Set env: GOOGLE_CLOUD_API_KEY
  const apiKey = process.env.GOOGLE_CLOUD_API_KEY

  if (!apiKey) {
    throw new Error('Google Cloud API key not configured')
  }

  const audioContent = Buffer.from(await audioBlob.arrayBuffer()).toString('base64')

  const response = await fetch(`https://speech.googleapis.com/v1/speech:recognize?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      config: {
        encoding: 'WEBM_OPUS',
        languageCode: language,
        enableAutomaticPunctuation: true,
      },
      audio: { content: audioContent },
    }),
  })

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`Google Cloud transcription failed: ${error}`)
  }

  const data = await response.json()
  return data.results?.[0]?.alternatives?.[0]?.transcript || ''
}

async function azureSpeechTranscribe(audioBlob: Blob, language: string): Promise<string> {
  // Requires: Azure Speech Services
  const key = process.env.AZURE_SPEECH_KEY
  const region = process.env.AZURE_SPEECH_REGION

  if (!key || !region) {
    throw new Error('Azure Speech credentials not configured')
  }

  const response = await fetch(
    `https://${region}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=${language}`,
    {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': key,
        'Content-Type': 'audio/wav',
      },
      body: audioBlob,
    }
  )

  if (!response.ok) throw new Error('Azure transcription failed')

  const data = await response.json()
  return data.DisplayText || ''
}

async function awsTranscribe(audioBlob: Blob, language: string): Promise<string> {
  void audioBlob
  void language
  throw new Error('AWS Transcribe provider is not configured in this build')
}

// NLU - Intent Recognition
export async function recognizeIntent(text: string, language: string = 'en'): Promise<{ intent: string; confidence: number; entities: Record<string, string> }> {
  const intents: Record<string, string[]> = {
    FIND_MENTOR: ['mentor', 'help', 'talk to', 'therapist', 'doctor', 'lawyer'],
    REQUEST_SUPPLY: ['food', 'water', 'medicine', 'supplies', 'need', 'want'],
    FIND_SHELTER: ['shelter', 'home', 'place to stay', 'refugee camp'],
    GET_ALERT: ['alert', 'crisis', 'news', 'what happening', 'update'],
    EMERGENCY: ['emergency', 'help', 'urgent', 'danger', 'attack', 'bomb'],
  }

  const lowerText = text.toLowerCase()
  let matchedIntent = 'UNKNOWN'
  let maxMatches = 0

  for (const [intent, keywords] of Object.entries(intents)) {
    const matches = keywords.filter((kw) => lowerText.includes(kw)).length
    if (matches > maxMatches) {
      maxMatches = matches
      matchedIntent = intent
    }
  }

  return {
    intent: matchedIntent,
    confidence: maxMatches > 0 ? 0.7 + maxMatches * 0.1 : 0.3,
    entities: extractEntities(text),
  }
}

function extractEntities(text: string): Record<string, string> {
  const entities: Record<string, string> = {}

  // Phone number
  const phoneMatch = text.match(/(?:\+\d{1,3})?[\d\s\-()]{10,}/g)
  if (phoneMatch) entities.phone = phoneMatch[0]

  // Location
  const locationMatch = text.match(/in\s+([A-Z][a-z\s]+)/i)
  if (locationMatch) entities.location = locationMatch[1]

  // People count
  const countMatch = text.match(/(\d+)\s+(?:people|persons|families)/i)
  if (countMatch) entities.count = countMatch[1]

  return entities
}

// Text-to-Speech (TTS)
export async function synthesizeSpeech(text: string, language: string = 'en'): Promise<string> {
  try {
    const provider = process.env.TEXT_TO_SPEECH_PROVIDER || 'GOOGLE_CLOUD'

    if (provider === 'GOOGLE_CLOUD') {
      return await googleCloudTTS(text, language)
    } else if (provider === 'AZURE') {
      return await azureTTS(text, language)
    } else {
      throw new Error(`Unknown TTS provider: ${provider}`)
    }
  } catch (error) {
    console.error('[Voice] TTS error:', error)
    throw error
  }
}

async function googleCloudTTS(text: string, language: string): Promise<string> {
  const apiKey = process.env.GOOGLE_CLOUD_API_KEY

  if (!apiKey) throw new Error('Google Cloud API key not configured')

  const response = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      input: { text },
      voice: { languageCode: language, name: getGoogleVoice(language) },
      audioConfig: { audioEncoding: 'MP3' },
    }),
  })

  if (!response.ok) throw new Error('Google Cloud TTS failed')

  const data = await response.json()
  return `data:audio/mp3;base64,${data.audioContent}`
}

async function azureTTS(text: string, language: string): Promise<string> {
  const key = process.env.AZURE_SPEECH_KEY
  const region = process.env.AZURE_SPEECH_REGION

  if (!key || !region) throw new Error('Azure Speech credentials not configured')

  const response = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST',
    headers: {
      'Ocp-Apim-Subscription-Key': key,
      'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': 'audio-16khz-32kbitrate-mono-mp3',
    },
    body: `<speak version='1.0' xml:lang='${language}'><voice name='${getAzureVoice(language)}'>${escapeSsml(text)}</voice></speak>`,
  })

  if (!response.ok) throw new Error('Azure TTS failed')

  const arrayBuffer = await response.arrayBuffer()
  return `data:audio/mp3;base64,${Buffer.from(arrayBuffer).toString('base64')}`
}

function escapeSsml(text: string) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function getGoogleVoice(language: string): string {
  const voices: Record<string, string> = {
    en: 'en-US-Neural2-C',
    es: 'es-ES-Neural2-A',
    fr: 'fr-FR-Neural2-A',
    ar: 'ar-XA-Standard-A',
    pt: 'pt-BR-Neural2-A',
    zh: 'zh-CN-Standard-A',
  }
  return voices[language] || voices.en
}

function getAzureVoice(language: string): string {
  const voices: Record<string, string> = {
    en: 'en-US-AriaNeural',
    es: 'es-ES-AlvaroNeural',
    fr: 'fr-FR-DeniseNeural',
    ar: 'ar-SA-FatimaNeural',
    pt: 'pt-BR-FranciscaNeural',
    zh: 'zh-CN-XiaoxiaoNeural',
  }
  return voices[language] || voices.en
}

// Log voice interaction
export async function logVoiceInteraction(
  userId: string,
  command: string,
  intent: string,
  confidence: number,
  responseText: string,
  success: boolean
): Promise<void> {
  try {
    await supabase.from('voice_interactions').insert({
      user_id: userId,
      session_id: `voice_${Date.now()}`,
      command,
      command_intent: intent,
      interpreted_text: command,
      confidence_score: confidence,
      response_text: responseText,
      success,
      language: 'en',
      duration_seconds: 0,
    })
  } catch (error) {
    console.error('[Voice] Error logging interaction:', error)
  }
}

// Voice command processing
export async function processVoiceCommand(command: VoiceCommand): Promise<VoiceResponse> {
  try {
    // Transcribe if audio provided
    let text = command.text
    if (command.audioData) {
      text = await transcribeAudio(command.audioData as Blob, command.language)
    }

    if (!text) {
      throw new Error('No text to process')
    }

    // Recognize intent
    const { intent, confidence, entities } = await recognizeIntent(text, command.language)

    // Generate response based on intent
    let responseText = ''
    let suggestions: string[] = []

    switch (intent) {
      case 'FIND_MENTOR':
        responseText = `I found mentors who can help. Would you like to connect with a counselor, doctor, or lawyer?`
        suggestions = ['counselor', 'doctor', 'lawyer']
        break
      case 'REQUEST_SUPPLY':
        responseText = `I'm matching you with nearby food and water distribution points. Which do you need most?`
        suggestions = ['food', 'water', 'medicine']
        break
      case 'FIND_SHELTER':
        responseText = `I found shelters near you. Would you like directions or contact information?`
        suggestions = ['directions', 'call shelter', 'more options']
        break
      case 'EMERGENCY':
        responseText = `This is an emergency. I'm alerting authorities and finding nearby help. Stay safe.`
        suggestions = ['call emergency', 'find shelter', 'contact mentor']
        break
      default:
        responseText = `I didn't understand. You can say: find mentor, request food, find shelter, or get alerts.`
        suggestions = ['find mentor', 'request food', 'find shelter', 'get alerts']
    }

    // Synthesize speech response
    const audioUrl = await synthesizeSpeech(responseText, command.language)

    // Log interaction
    await logVoiceInteraction(command.userId, text, intent, confidence, responseText, true)

    return {
      text: responseText,
      audioUrl,
      intent,
      confidence,
      suggestions,
    }
  } catch (error) {
    console.error('[Voice] Error processing command:', error)
    throw error
  }
}
