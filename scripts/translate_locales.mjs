import fs from 'fs'
import path from 'path'
import { translate } from '@vitalets/google-translate-api'

const MESSAGES_DIR = path.join(process.cwd(), 'messages')

// --- CONFIGURATION ---
// 1. OPENAI SETUP: If you add an API key here (or in your .env), the script will use OpenAI and translate everything instantly.
const OPENAI_API_KEY = process.env.OPENAI_API_KEY || '' // e.g. 'sk-proj-...'

// 2. FREE API SETUP: If no OpenAI key is found, it uses the free Google API.
// To avoid getting blocked, we will only process a few languages per script run.
const MAX_LANGUAGES_PER_RUN = 2 // Process only 2 languages each time you run the script
const FREE_API_DELAY_MS = 1500 // Wait 1.5 seconds between each word to avoid rate limits

// List of all supported locales except 'en'
const ALL_LOCALES = [
  'es', 'fr', 'de', 'it', 'pt', 'pl', 'nl', 'el', 'cs', 'sv', 'no', 'da', 'eu', 'ca', 'gl',
  'zh-CN', 'zh-TW', 'ja', 'ko', 'hi', 'bn', 'th', 'vi', 'id', 'fil', 'my', 'km', 'lo', 'si',
  'ta', 'te', 'mr', 'tl', 'ms', 'pa', 'gu', 'kn', 'ml',
  'ar', 'ar-EG', 'ar-SA', 'ar-AE', 'ar-MA', 'he', 'fa', 'tr', 'ur', 'sw', 'am', 'so', 'ny',
  'ru', 'uk', 'ro', 'hu', 'hr', 'qu', 'ay', 'gn'
]

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

// --- TRANSLATION METHODS ---

// Method A: Free Google Translate (One string at a time, slow with retries)
async function translateWithGoogle(text, targetLang, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await translate(text, { to: targetLang })
      return res.text
    } catch (error) {
      if (i === retries - 1) {
        console.error(`[Google Free API] Failed to translate "${text}" to ${targetLang}`, error.message)
        return text // fallback to original
      }
      // Exponential backoff
      await sleep(FREE_API_DELAY_MS * (i + 2))
    }
  }
}

// Method B: OpenAI API (Fast, Translates an entire batch of text at once)
async function translateWithOpenAI(textObj, targetLang) {
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${OPENAI_API_KEY}`
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { 
            role: 'system', 
            content: `You are an expert app localizer. Translate the values of the following JSON object into the ${targetLang} language. Return ONLY the JSON object with the exact same keys, but translated values. Do not translate any variables wrapped in curly braces like {name} or {count}.` 
          },
          { 
            role: 'user', 
            content: JSON.stringify(textObj) 
          }
        ],
        temperature: 0.1
      })
    })

    const data = await response.json()
    if (data.error) throw new Error(data.error.message)

    let content = data.choices[0].message.content
    // Clean markdown blocks if OpenAI returns them
    content = content.replace(/^```json\s*/, '').replace(/\s*```$/, '')
    
    return JSON.parse(content)
  } catch (error) {
    console.error(`[OpenAI API] Failed to translate batch to ${targetLang}:`, error.message)
    return textObj // fallback to original on failure
  }
}

// --- MAIN PROCESS ---
async function processTranslations() {
  const enPath = path.join(MESSAGES_DIR, 'en.json')
  const enData = JSON.parse(fs.readFileSync(enPath, 'utf8'))
  
  let languagesProcessedInThisRun = 0

  console.log(`\n🌍 Starting Translation Sync`)
  console.log(`Mode: ${OPENAI_API_KEY ? '🚀 OpenAI API (Fast Mode)' : '🌱 Safe Batch Mode (Free)'}`)
  
  for (const lang of ALL_LOCALES) {
    // If using the free API, enforce the run limit safely
    if (!OPENAI_API_KEY && languagesProcessedInThisRun >= MAX_LANGUAGES_PER_RUN) {
      console.log(`\n✨ Successfully processed a batch of ${MAX_LANGUAGES_PER_RUN} languages!`)
      console.log(`☕ Taking a mandatory coffee break to keep our translation service happy.`)
      console.log(`Feel free to run the script again whenever you're ready for the next batch!`)
      break
    }

    const file = `${lang}.json`
    const targetPath = path.join(MESSAGES_DIR, file)
    
    let targetData = {}
    if (fs.existsSync(targetPath)) {
      try {
        targetData = JSON.parse(fs.readFileSync(targetPath, 'utf8'))
      } catch (error) {
        throw new Error(`Unable to parse locale file: ${targetPath}`, { cause: error })
      }
    }

    let itemsToTranslate = {}
    let translatedCount = 0

    // 1. Identify which strings actually need translation
    for (const [namespace, items] of Object.entries(enData)) {
      if (!targetData[namespace]) targetData[namespace] = {}
      
      for (const [key, value] of Object.entries(items)) {
        // If the translation is missing, or is still identical to English (and not just a short universal word)
        if (!targetData[namespace][key] || (targetData[namespace][key] === value && value.length > 3)) {
          // Skip complex interpolated strings for the free API to avoid breaking code
          if (!OPENAI_API_KEY && value.includes('{')) {
             targetData[namespace][key] = value 
             continue
          }
          
          if (!itemsToTranslate[namespace]) itemsToTranslate[namespace] = {}
          itemsToTranslate[namespace][key] = value
        }
      }
    }

    const namespacesNeeded = Object.keys(itemsToTranslate)
    if (namespacesNeeded.length === 0) {
      console.log(`⚡ ${file} is completely up to date!`)
      continue // Skip to next language
    }

    console.log(`\n⏳ Translating ${file}...`)
    languagesProcessedInThisRun++

    // 2. Perform the translations
    if (OPENAI_API_KEY) {
      // --- FAST MODE (OPENAI) ---
      for (const namespace of namespacesNeeded) {
        console.log(`  Translating section [${namespace}] with OpenAI...`)
        const translatedBatch = await translateWithOpenAI(itemsToTranslate[namespace], lang)
        
        for (const [key, translatedValue] of Object.entries(translatedBatch)) {
          targetData[namespace][key] = translatedValue
          translatedCount++
        }
      }
    } else {
      // --- SLOW MODE (FREE GOOGLE API) ---
      for (const namespace of namespacesNeeded) {
        for (const [key, value] of Object.entries(itemsToTranslate[namespace])) {
          console.log(`  Translating [${namespace}.${key}] -> ${lang}...`)
          const translated = await translateWithGoogle(value, lang)
          targetData[namespace][key] = translated
          translatedCount++
          await sleep(FREE_API_DELAY_MS) // Wait between words so Google doesn't block us
        }
      }
    }
    
    // 3. Save the file
    fs.writeFileSync(targetPath, JSON.stringify(targetData, null, 2))
    console.log(`✅ Saved ${file}. Translated ${translatedCount} new strings.`)
  }
  
  console.log("\n✅ Sync Complete!")
}

processTranslations()
