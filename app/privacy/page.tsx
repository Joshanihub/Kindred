export default function PrivacyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="flex-1 container mx-auto px-4 py-16 max-w-3xl">
        <h1 className="text-4xl font-bold text-foreground mb-6">Privacy Policy</h1>
        <p className="text-muted-foreground leading-7">
          ACCORD only collects information needed to provide account, donation, volunteer,
          safety, and community features. Sensitive records are handled through encrypted
          storage paths and access-controlled API routes.
        </p>
      </div>
    </div>
  )
}
