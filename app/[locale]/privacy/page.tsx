'use client'

import { useTranslations } from 'next-intl'
import { TranslatedText } from '@/components/translated-text'

export default function PrivacyPage() {
  const t = useTranslations('privacy')

  return (
    <div className="min-h-screen bg-background py-20">
      <div className="container mx-auto px-4 max-w-3xl space-y-12">
        <div className="space-y-4">
          <h1 className="text-4xl font-bold tracking-tight">{t('title')}</h1>
          <p className="text-muted-foreground italic">{t('last_updated')}<TranslatedText messageKey="ui_text.text_407fa3d28ef7" /></p>
        </div>

        <section className="space-y-4">
          <h2 className="text-2xl font-bold">{t('section1_title')}</h2>
          <p className="text-muted-foreground leading-relaxed">
            {t('section1_content')}
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-2xl font-bold">{t('section2_title')}</h2>
          <ul className="list-disc pl-6 space-y-2 text-muted-foreground">
            <li><strong>{t('account_info_label')}<TranslatedText messageKey="ui_text.text_05a79f06cf3f" /></strong> {t('account_info_desc')}</li>
            <li><strong>{t('verification_data_label')}<TranslatedText messageKey="ui_text.text_05a79f06cf3f" /></strong> {t('verification_data_desc')}</li>
            <li><strong>{t('usage_data_label')}<TranslatedText messageKey="ui_text.text_05a79f06cf3f" /></strong> {t('usage_data_desc')}</li>
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="text-2xl font-bold">{t('section3_title')}</h2>
          <p className="text-muted-foreground leading-relaxed">
            {t('section3_content')}
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-2xl font-bold">{t('section4_title')}</h2>
          <p className="text-muted-foreground leading-relaxed">
            {t('section4_content')}
          </p>
        </section>

        <div className="pt-8 border-t">
          <p className="text-sm text-muted-foreground text-center">
            {t('questions_footer')}<TranslatedText messageKey="ui_text.text_2fc1c9240e7a" /></p>
        </div>
      </div>
    </div>
  )
}
