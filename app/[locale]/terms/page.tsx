'use client'
import { TranslatedText } from '@/components/translated-text'

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-background py-20">
      <div className="container mx-auto px-4 max-w-3xl space-y-12">
        <div className="space-y-4">
          <h1 className="text-4xl font-bold tracking-tight"><TranslatedText messageKey="auth.terms" /></h1>
          <p className="text-muted-foreground italic"><TranslatedText messageKey="ui_text.text_c73afa0af080" /></p>
        </div>

        <section className="space-y-4">
          <h2 className="text-2xl font-bold"><TranslatedText messageKey="ui_text.text_dc556ba4e82d" /></h2>
          <p className="text-muted-foreground leading-relaxed"><TranslatedText messageKey="ui_text.text_a11431ddea9c" /></p>
        </section>

        <section className="space-y-4">
          <h2 className="text-2xl font-bold"><TranslatedText messageKey="ui_text.text_2f85074942c7" /></h2>
          <p className="text-muted-foreground leading-relaxed"><TranslatedText messageKey="ui_text.text_f513a56c7280" /></p>
          <ul className="list-disc pl-6 space-y-2 text-muted-foreground">
            <li><TranslatedText messageKey="ui_text.text_b454e6e1210f" /></li>
            <li><TranslatedText messageKey="ui_text.text_6b156595457d" /></li>
            <li><TranslatedText messageKey="ui_text.text_b45e980aa97d" /></li>
            <li><TranslatedText messageKey="ui_text.text_49115d3401a9" /></li>
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="text-2xl font-bold"><TranslatedText messageKey="ui_text.text_afd5b009bef1" /></h2>
          <p className="text-muted-foreground leading-relaxed"><TranslatedText messageKey="ui_text.text_ff6a9cbf9fa2" /></p>
        </section>

        <section className="space-y-4">
          <h2 className="text-2xl font-bold"><TranslatedText messageKey="ui_text.text_91121487238e" /></h2>
          <p className="text-muted-foreground leading-relaxed"><TranslatedText messageKey="ui_text.text_979681d4b11b" /></p>
        </section>

        <div className="pt-8 border-t">
          <p className="text-sm text-muted-foreground text-center"><TranslatedText messageKey="ui_text.text_94330e2e8a19" /></p>
        </div>
      </div>
    </div>
  )
}
