'use client'

import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Shield, Zap, Globe, Users, Heart, ArrowRight, BarChart3, Lock, MessageSquare } from 'lucide-react'
import Link from 'next/link'

export default function PlatformPage() {
  const t = useTranslations('platform')

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <section className="relative py-20 md:py-32 overflow-hidden border-b">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl space-y-6">
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight text-foreground">
              {t('hero_title') || 'The Operating System for Global Solidarity.'}
            </h1>
            <p className="text-xl text-muted-foreground leading-relaxed">
              {t('hero_subtitle') || 'ACCORD is a high-integrity platform connecting awareness, action, and community in real-time. Built for impact, designed for safety.'}
            </p>
            <div className="flex flex-wrap gap-4 pt-4">
              <Button size="lg" asChild>
                <Link href="/auth/sign-up">Start Your Impact</Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/awareness">Explore Awareness Hub</Link>
              </Button>
            </div>
          </div>
        </div>
        <div className="absolute top-1/2 right-0 -translate-y-1/2 w-1/3 h-full bg-gradient-to-l from-primary/5 to-transparent hidden lg:block" />
      </section>

      {/* Core Technology */}
      <section className="py-24 bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="text-center max-w-2xl mx-auto mb-16 space-y-4">
            <h2 className="text-3xl font-bold">Built on Trust & Transparency</h2>
            <p className="text-muted-foreground">Our architecture ensures every action is verified and every contribution is tracked.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <Card className="bg-background border-none shadow-sm">
              <CardContent className="pt-6 space-y-4">
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                  <BarChart3 className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-xl font-bold">Verifiable Impact</h3>
                <p className="text-sm text-muted-foreground">Every donation is logged on a private ledger and verified against real-world fulfillment data. No more wondering where your money went.</p>
              </CardContent>
            </Card>

            <Card className="bg-background border-none shadow-sm">
              <CardContent className="pt-6 space-y-4">
                <div className="w-12 h-12 rounded-lg bg-secondary/10 flex items-center justify-center">
                  <Lock className="w-6 h-6 text-secondary" />
                </div>
                <h3 className="text-xl font-bold">Privacy First</h3>
                <p className="text-sm text-muted-foreground">Advanced encryption and anonymous community identities protect activists and aid workers in sensitive regions.</p>
              </CardContent>
            </Card>

            <Card className="bg-background border-none shadow-sm">
              <CardContent className="pt-6 space-y-4">
                <div className="w-12 h-12 rounded-lg bg-accent/10 flex items-center justify-center">
                  <Zap className="w-6 h-6 text-accent" />
                </div>
                <h3 className="text-xl font-bold">Real-time Awareness</h3>
                <p className="text-sm text-muted-foreground">Aggregated data from ACLED and local trusted sources provides the world's most accurate daily humanitarian feed.</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* The Ecosystem */}
      <section className="py-24">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <div className="space-y-8">
              <h2 className="text-4xl font-bold tracking-tight">A Unified Ecosystem for Change.</h2>
              <div className="space-y-6">
                <div className="flex gap-4">
                  <div className="shrink-0 w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <Globe className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h4 className="font-bold">Global Reach, Local Depth</h4>
                    <p className="text-muted-foreground text-sm">We provide global crisis maps while supporting hyper-local grassroots organizing in over 60 languages.</p>
                  </div>
                </div>
                <div className="flex gap-4">
                  <div className="shrink-0 w-10 h-10 rounded-full bg-secondary/10 flex items-center justify-center">
                    <Heart className="w-5 h-5 text-secondary" />
                  </div>
                  <div>
                    <h4 className="font-bold">Verified Contributions</h4>
                    <p className="text-muted-foreground text-sm">Donations, volunteer hours, and skills are all verified by ACCORD staff or trusted partner organizations.</p>
                  </div>
                </div>
                <div className="flex gap-4">
                  <div className="shrink-0 w-10 h-10 rounded-full bg-accent/10 flex items-center justify-center">
                    <MessageSquare className="w-5 h-5 text-accent" />
                  </div>
                  <div>
                    <h4 className="font-bold">Safe Communication</h4>
                    <p className="text-muted-foreground text-sm">End-to-end encrypted messaging and moderated forums ensure information flows safely without surveillance.</p>
                  </div>
                </div>
              </div>
            </div>
            <div className="relative">
              <div className="aspect-square rounded-3xl bg-gradient-to-br from-primary/20 via-secondary/20 to-accent/20 p-8 flex items-center justify-center">
                <div className="grid grid-cols-2 gap-4 w-full">
                  <div className="bg-background rounded-2xl p-6 shadow-xl space-y-2">
                    <Users className="w-8 h-8 text-primary" />
                    <p className="text-2xl font-bold">2.4M+</p>
                    <p className="text-xs text-muted-foreground">Community Members</p>
                  </div>
                  <div className="bg-background rounded-2xl p-6 shadow-xl space-y-2 translate-y-8">
                    <Globe className="h-8 w-8 text-secondary" />
                    <p className="text-2xl font-bold">140+</p>
                    <p className="text-xs text-muted-foreground">Countries Impacted</p>
                  </div>
                  <div className="bg-background rounded-2xl p-6 shadow-xl space-y-2">
                    <Shield className="h-8 w-8 text-accent" />
                    <p className="text-2xl font-bold">100%</p>
                    <p className="text-xs text-muted-foreground">Verified Campaigns</p>
                  </div>
                  <div className="bg-background rounded-2xl p-6 shadow-xl space-y-2 translate-y-8">
                    <Zap className="h-8 w-8 text-primary" />
                    <p className="text-2xl font-bold">$180M</p>
                    <p className="text-xs text-muted-foreground">Direct Aid Facilitated</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-primary text-primary-foreground py-24">
        <div className="container mx-auto px-4 text-center space-y-8">
          <h2 className="text-3xl md:text-5xl font-bold">Join the future of humanitarian action.</h2>
          <div className="flex justify-center gap-4">
            <Button size="lg" variant="secondary" asChild>
              <Link href="/auth/sign-up">Get Started Now</Link>
            </Button>
            <Button size="lg" variant="outline" className="bg-transparent text-primary-foreground border-primary-foreground hover:bg-primary-foreground hover:text-primary" asChild>
              <Link href="/contact">Partner with Us</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  )
}
