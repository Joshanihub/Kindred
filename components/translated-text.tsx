import { useTranslations } from 'next-intl'

interface TranslatedTextProps {
  messageKey: string
}

export function TranslatedText({ messageKey }: TranslatedTextProps) {
  const t = useTranslations()
  return t(messageKey)
}
