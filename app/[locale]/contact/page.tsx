export default function ContactPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="flex-1 container mx-auto px-4 py-16 max-w-3xl">
        <h1 className="text-4xl font-bold text-foreground mb-6">Contact</h1>
        <p className="text-muted-foreground leading-7">
          For partnership, moderation, or support requests, email the ACCORD team at
          support@accord.local. We review urgent safety reports first and route partnership
          inquiries to the operations team.
        </p>
      </div>
    </div>
  )
}
