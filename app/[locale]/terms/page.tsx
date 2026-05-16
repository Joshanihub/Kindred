'use client'

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-background py-20">
      <div className="container mx-auto px-4 max-w-3xl space-y-12">
        <div className="space-y-4">
          <h1 className="text-4xl font-bold tracking-tight">Terms of Service</h1>
          <p className="text-muted-foreground italic">Effective Date: May 16, 2026</p>
        </div>

        <section className="space-y-4">
          <h2 className="text-2xl font-bold">1. Acceptance of Terms</h2>
          <p className="text-muted-foreground leading-relaxed">
            By accessing or using the ACCORD platform, you agree to be bound by these Terms of Service and all applicable humanitarian laws and regulations.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-2xl font-bold">2. Ethical Conduct</h2>
          <p className="text-muted-foreground leading-relaxed">
            ACCORD is a space for solidarity. Users agree not to:
          </p>
          <ul className="list-disc pl-6 space-y-2 text-muted-foreground">
            <li>Post misinformation or unverified crisis reports.</li>
            <li>Use the platform for political propaganda or hate speech.</li>
            <li>Attempt to bypass security measures or harvest user data.</li>
            <li>Misrepresent their identity or organizational affiliation.</li>
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="text-2xl font-bold">3. Financial Contributions</h2>
          <p className="text-muted-foreground leading-relaxed">
            ACCORD facilitates donations directly to verified organizations. While we audit all partners, we are not responsible for the final disbursement of funds by the recipient organization. All donations are non-refundable unless required by law.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-2xl font-bold">4. Moderation and Termination</h2>
          <p className="text-muted-foreground leading-relaxed">
            We reserve the right to moderate content and terminate accounts that violate our safety standards or ethical guidelines without prior notice.
          </p>
        </section>

        <div className="pt-8 border-t">
          <p className="text-sm text-muted-foreground text-center">
            For legal inquiries, please contact legal@accord.org
          </p>
        </div>
      </div>
    </div>
  )
}
