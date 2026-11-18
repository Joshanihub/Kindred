'use client'

import React, { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Languages, Volume2, VolumeX, Loader2 } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { TranslatedText } from '@/components/translated-text'

interface PostProps {
  id: string
  author: string
  content: string
  originalLanguage: string
  timestamp: string
}

export function CommunityPost({ author, content, originalLanguage, timestamp }: PostProps) {
  const locale = useLocale()
  const t = useTranslations('community')
  const [translatedContent, setTranslatedContent] = useState<string | null>(null)
  const [isTranslating, setIsTranslating] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)

  const handleTranslate = async () => {
    if (translatedContent) {
      setTranslatedContent(null)
      return
    }

    setIsTranslating(true)
    try {
      // In production: Call Legacy integration Edge Function with LLM
      // const { data } = await database.functions.invoke('translate', { body: { content, target: locale } })
      
      // Simulation for now
      await new Promise(resolve => setTimeout(resolve, 800))
      setTranslatedContent(`[${t('translate_post')} ${locale}]: ${content} (Verified)`)
    } catch (error) {
      console.error('Translation failed:', error)
    } finally {
      setIsTranslating(false)
    }
  }

  const handleSpeak = () => {
    if (isSpeaking) {
      window.speechSynthesis.cancel()
      setIsSpeaking(false)
      return
    }

    const utterance = new SpeechSynthesisUtterance(translatedContent || content)
    utterance.lang = translatedContent ? locale : originalLanguage
    utterance.onend = () => setIsSpeaking(false)
    
    setIsSpeaking(true)
    window.speechSynthesis.speak(utterance)
  }

  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardHeader className="flex flex-row items-center justify-between py-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold">
            {author[0]}
          </div>
          <div>
            <p className="text-sm font-semibold">{author}</p>
            <p className="text-xs text-muted-foreground">{timestamp}</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={handleTranslate} 
            disabled={isTranslating || locale === originalLanguage}
            title={t('translate_post')}
          >
            {isTranslating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Languages className="h-4 w-4" />}
          </Button>
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={handleSpeak}
            title={t('listen_to_post')}
          >
            {isSpeaking ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <p className="text-sm leading-relaxed">
          {translatedContent || content}
        </p>
        {translatedContent && (
          <p className="text-[10px] text-muted-foreground mt-2 italic">
            {t('original')}<TranslatedText messageKey="ui_text.text_ceca32e90472" />{originalLanguage}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
