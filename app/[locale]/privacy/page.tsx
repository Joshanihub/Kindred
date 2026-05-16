'use client'

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-background py-20">
      <div className="container mx-auto px-4 max-w-3xl space-y-12">
        <div className="space-y-4">
          <h1 className="text-4xl font-bold tracking-tight">Privacy Policy</h1>
          <p className="text-muted-foreground italic">Last Updated: May 16, 2026</p>
        </div>

        <section className="space-y-4">
          <h2 className="text-2xl font-bold">1. Our Commitment to Your Privacy</h2>
          <p className="text-muted-foreground leading-relaxed">
            At ACCORD, we understand that our users often operate in sensitive, high-risk environments. Protecting your data is not just a legal requirement for us—it is a core humanitarian principle.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-2xl font-bold">2. Data We Collect</h2>
          <ul className="list-disc pl-6 space-y-2 text-muted-foreground">
            <li><strong>Account Information:</strong> Display name, email address (optional for some features), and profile preferences.</li>
            <li><strong>Verification Data:</strong> For organizations and volunteers, we collect necessary professional credentials which are encrypted and never shared.</li>
            <li><strong>Usage Data:</strong> Anonymous technical information to improve platform performance and stability.</li>
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="text-2xl font-bold">3. How We Use Your Data</h2>
          <p className="text-muted-foreground leading-relaxed">
            We use your information exclusively to facilitate humanitarian action. We do not sell your data. We do not use your data for advertising.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-2xl font-bold">4. Data Residency and Security</h2>
          <p className="text-muted-foreground leading-relaxed">
            Your data is stored securely using industry-standard encryption. In crisis situations, we prioritize local data residency where possible to protect users from external surveillance.
          </p>
        </section>

        <div className="pt-8 border-t">
          <p className="text-sm text-muted-foreground text-center">
            Questions? Contact our Data Protection Officer at privacy@accord.org
          </p>
        </div>
      </div>
    </div>
  )
}
