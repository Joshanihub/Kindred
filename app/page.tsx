'use client'

import Link from 'next/link'
import { Header } from '@/components/header'
import { Footer } from '@/components/footer'
import { Button } from '@/components/ui/button'
import { AlertCircle, Users, Heart, Globe, TrendingUp, Shield } from 'lucide-react'

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />

      {/* Hero Section */}
      <section className="flex-1 container mx-auto px-4 py-20 md:py-32">
        <div className="max-w-4xl mx-auto text-center space-y-6">
          <div className="inline-block">
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent/10 text-accent border border-accent/20">
              <Globe className="w-4 h-4" />
              <span className="text-sm font-medium">Global Awareness Platform</span>
            </span>
          </div>

          <h1 className="text-5xl md:text-6xl font-bold text-balance text-foreground leading-tight">
            Informed. Connected.
            <br />
            <span className="text-primary">Doing Something Real.</span>
          </h1>

          <p className="text-xl text-muted-foreground text-balance max-w-2xl mx-auto">
            Stay updated on global humanitarian crises with trusted, curated sources. Donate to verified campaigns. Volunteer locally. Organize in safe communities.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <Button size="lg" asChild>
              <Link href="/awareness">
                <AlertCircle className="w-5 h-5 mr-2" />
                Explore Updates
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/campaigns">
                <Heart className="w-5 h-5 mr-2" />
                Browse Campaigns
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Three Pillars */}
      <section className="bg-card border-t border-b border-border py-16 md:py-24">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-foreground">Three Pillars of Impact</h2>
            <p className="text-muted-foreground mt-2">How ACCORD connects awareness to action to community</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Awareness */}
            <div className="p-6 rounded-lg border border-border bg-background hover:border-primary transition-colors">
              <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                <AlertCircle className="w-6 h-6 text-primary" />
              </div>
              <h3 className="text-xl font-bold text-foreground mb-2">Awareness</h3>
              <p className="text-muted-foreground mb-4">
                Trusted updates from verified sources, editorial curation, and rule-based theme switching. Not internet noise—real context about what matters.
              </p>
              <Link href="/awareness" className="text-primary font-semibold hover:underline inline-flex items-center gap-2">
                Learn more →
              </Link>
            </div>

            {/* Action */}
            <div className="p-6 rounded-lg border border-border bg-background hover:border-secondary transition-colors">
              <div className="w-12 h-12 rounded-lg bg-secondary/10 flex items-center justify-center mb-4">
                <Heart className="w-6 h-6 text-secondary" />
              </div>
              <h3 className="text-xl font-bold text-foreground mb-2">Action</h3>
              <p className="text-muted-foreground mb-4">
                Donate, volunteer, share, and organize. Every action is tracked and verified. See the real impact of your contribution.
              </p>
              <Link href="/campaigns" className="text-secondary font-semibold hover:underline inline-flex items-center gap-2">
                Take action →
              </Link>
            </div>

            {/* Community */}
            <div className="p-6 rounded-lg border border-border bg-background hover:border-accent transition-colors">
              <div className="w-12 h-12 rounded-lg bg-accent/10 flex items-center justify-center mb-4">
                <Users className="w-6 h-6 text-accent" />
              </div>
              <h3 className="text-xl font-bold text-foreground mb-2">Community</h3>
              <p className="text-muted-foreground mb-4">
                Anonymous, moderated, multilingual spaces. Safe communities for organizing locally, sharing experiences, and supporting each other.
              </p>
              <Link href="/community" className="text-accent font-semibold hover:underline inline-flex items-center gap-2">
                Join us →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="container mx-auto px-4 py-16 md:py-24">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
          <div className="space-y-6">
            <h2 className="text-3xl md:text-4xl font-bold text-foreground">Why ACCORD?</h2>
            
            <div className="space-y-4">
              <div className="flex gap-4">
                <Shield className="w-6 h-6 text-primary flex-shrink-0 mt-1" />
                <div>
                  <h4 className="font-semibold text-foreground mb-1">Verified Sources</h4>
                  <p className="text-muted-foreground text-sm">We curate from trusted calendars and editorial sources, not random internet scraping.</p>
                </div>
              </div>

              <div className="flex gap-4">
                <TrendingUp className="w-6 h-6 text-secondary flex-shrink-0 mt-1" />
                <div>
                  <h4 className="font-semibold text-foreground mb-1">Track Real Impact</h4>
                  <p className="text-muted-foreground text-sm">See exactly where your donations go and the tangible impact they create.</p>
                </div>
              </div>

              <div className="flex gap-4">
                <Users className="w-6 h-6 text-accent flex-shrink-0 mt-1" />
                <div>
                  <h4 className="font-semibold text-foreground mb-1">Safe Communities</h4>
                  <p className="text-muted-foreground text-sm">Anonymous posting, intelligent moderation, and multilingual support for everyone.</p>
                </div>
              </div>

              <div className="flex gap-4">
                <Globe className="w-6 h-6 text-primary flex-shrink-0 mt-1" />
                <div>
                  <h4 className="font-semibold text-foreground mb-1">Global + Local</h4>
                  <p className="text-muted-foreground text-sm">Understand global crises while organizing locally. Act where it matters most.</p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-primary/10 via-secondary/10 to-accent/10 rounded-lg p-12 flex items-center justify-center min-h-96">
            <div className="text-center space-y-4">
              <div className="text-6xl font-bold text-primary/20">∞</div>
              <p className="text-muted-foreground">Real stories. Real impact. Real change.</p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-primary text-primary-foreground py-16">
        <div className="container mx-auto px-4 text-center space-y-6">
          <h2 className="text-3xl md:text-4xl font-bold">Ready to make a difference?</h2>
          <p className="text-lg text-primary-foreground/90 max-w-2xl mx-auto">
            Join thousands of people staying informed and taking action on the issues that matter.
          </p>
          <Button size="lg" variant="secondary" asChild>
            <Link href="/auth/sign-up">Start Now</Link>
          </Button>
        </div>
      </section>

      <Footer />
    </div>
  )
}
