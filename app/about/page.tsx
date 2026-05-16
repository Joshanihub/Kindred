export default function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="flex-1 container mx-auto px-4 py-16 max-w-3xl">
        <h1 className="text-4xl font-bold text-foreground mb-6">About ACCORD</h1>
        <p className="text-muted-foreground leading-7">
          ACCORD helps people find trusted humanitarian updates, support verified campaigns,
          volunteer locally, and organize in safer community spaces.
        </p>
      </div>
    </div>
  )
}
