'use client'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { 
  AlertCircle, 
  Heart, 
  Users, 
  Database, 
  Lock,
  Globe,
  Zap,
  Check,
  BarChart3,
  Layers
} from 'lucide-react'
import Link from 'next/link'

export default function PlatformPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Hero */}
      <section className="bg-gradient-to-r from-primary/10 via-secondary/10 to-accent/10 border-b border-border py-16">
        <div className="container mx-auto px-4">
          <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-3">
            The ACCORD Platform
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl">
            A comprehensive humanitarian response platform connecting verified information, actionable campaigns, and safe communities.
          </p>
        </div>
      </section>

      <div className="flex-1 container mx-auto px-4 py-16">
        {/* Platform Overview */}
        <section className="mb-20">
          <h2 className="text-3xl font-bold text-foreground mb-8">How ACCORD Works</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Awareness Module */}
            <Card className="border-primary/20 hover:border-primary transition-colors">
              <CardHeader>
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                  <AlertCircle className="w-6 h-6 text-primary" />
                </div>
                <CardTitle>Daily Awareness</CardTitle>
                <CardDescription>
                  Real-time humanitarian intelligence
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Curated updates from trusted humanitarian organizations, news agencies, and on-the-ground reporters. Our verification system ensures accuracy and prevents misinformation.
                </p>
                <ul className="space-y-2 text-sm">
                  <li className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
                    <span>Verified sources only</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
                    <span>Real-time impact metrics</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
                    <span>Theme-based filtering</span>
                  </li>
                </ul>
                <Button variant="outline" className="w-full" asChild>
                  <Link href="/awareness">Explore Updates</Link>
                </Button>
              </CardContent>
            </Card>

            {/* Campaigns Module */}
            <Card className="border-secondary/20 hover:border-secondary transition-colors">
              <CardHeader>
                <div className="w-12 h-12 rounded-lg bg-secondary/10 flex items-center justify-center mb-4">
                  <Heart className="w-6 h-6 text-secondary" />
                </div>
                <CardTitle>Action Campaigns</CardTitle>
                <CardDescription>
                  Support causes that matter
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Verified fundraising and volunteer campaigns. Every donation is tracked from source to impact. Campaigns are vettted for legitimacy and aligned with humanitarian principles.
                </p>
                <ul className="space-y-2 text-sm">
                  <li className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-secondary flex-shrink-0 mt-0.5" />
                    <span>Transparent fund tracking</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-secondary flex-shrink-0 mt-0.5" />
                    <span>Secure donations</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-secondary flex-shrink-0 mt-0.5" />
                    <span>Progress tracking</span>
                  </li>
                </ul>
                <Button variant="outline" className="w-full" asChild>
                  <Link href="/campaigns">Browse Campaigns</Link>
                </Button>
              </CardContent>
            </Card>

            {/* Community Module */}
            <Card className="border-accent/20 hover:border-accent transition-colors">
              <CardHeader>
                <div className="w-12 h-12 rounded-lg bg-accent/10 flex items-center justify-center mb-4">
                  <Users className="w-6 h-6 text-accent" />
                </div>
                <CardTitle>Safe Communities</CardTitle>
                <CardDescription>
                  Organize locally, safely
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Moderated community spaces for local organizing. Anonymous posting available. Multilingual support ensures global accessibility and cultural sensitivity.
                </p>
                <ul className="space-y-2 text-sm">
                  <li className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-accent flex-shrink-0 mt-0.5" />
                    <span>Anonymous participation</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-accent flex-shrink-0 mt-0.5" />
                    <span>AI-assisted moderation</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-accent flex-shrink-0 mt-0.5" />
                    <span>Multilingual support</span>
                  </li>
                </ul>
                <Button variant="outline" className="w-full" asChild>
                  <Link href="/community">Join Communities</Link>
                </Button>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Technical Architecture */}
        <section className="mb-20">
          <h2 className="text-3xl font-bold text-foreground mb-8">Technical Foundation</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2 mb-4">
                  <Database className="w-5 h-5 text-primary" />
                  <CardTitle className="text-lg">Data Architecture</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                <p>
                  ACCORD uses a secure, scalable database architecture built on PostgreSQL with Supabase for real-time capabilities.
                </p>
                <ul className="space-y-2">
                  <li>• Encrypted storage for sensitive user data</li>
                  <li>• Real-time sync for community updates</li>
                  <li>• Row-level security for privacy</li>
                  <li>• Audit logs for compliance</li>
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center gap-2 mb-4">
                  <Lock className="w-5 h-5 text-secondary" />
                  <CardTitle className="text-lg">Security & Privacy</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                <p>
                  Security-first design protects user data and ensures safe community participation.
                </p>
                <ul className="space-y-2">
                  <li>• End-to-end encryption for sensitive content</li>
                  <li>• Anonymous posting with IP masking</li>
                  <li>• OAuth for secure authentication</li>
                  <li>• GDPR-compliant data handling</li>
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center gap-2 mb-4">
                  <BarChart3 className="w-5 h-5 text-accent" />
                  <CardTitle className="text-lg">Impact Analytics</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                <p>
                  Track and verify the real-world impact of campaigns and volunteer efforts.
                </p>
                <ul className="space-y-2">
                  <li>• Donation tracking and verification</li>
                  <li>• Volunteer hour metrics</li>
                  <li>• Campaign progress visualization</li>
                  <li>• Impact reporting dashboards</li>
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center gap-2 mb-4">
                  <Zap className="w-5 h-5 text-primary" />
                  <CardTitle className="text-lg">Performance</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                <p>
                  Built for speed and reliability at global scale.
                </p>
                <ul className="space-y-2">
                  <li>• CDN delivery for instant loads</li>
                  <li>• Optimized search and filtering</li>
                  <li>• Real-time notifications</li>
                  <li>• 99.9% uptime SLA</li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Key Features */}
        <section className="mb-20">
          <h2 className="text-3xl font-bold text-foreground mb-8">Platform Features</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              { icon: AlertCircle, title: 'Verification System', desc: 'All campaigns and sources are manually verified by our team.' },
              { icon: Globe, title: 'Multilingual', desc: 'Platform available in 15+ languages with cultural localization.' },
              { icon: Layers, title: 'Modular Design', desc: 'Use individual modules or the full platform integration.' },
              { icon: BarChart3, title: 'Impact Reporting', desc: 'Transparent metrics on donations, volunteers, and outcomes.' },
              { icon: Lock, title: 'Privacy First', desc: 'Anonymous participation available. Data minimization by design.' },
              { icon: Zap, title: 'Real-time Updates', desc: 'Live notifications for campaign progress and community activity.' },
            ].map((feature, idx) => {
              const Icon = feature.icon
              return (
                <Card key={idx}>
                  <CardContent className="pt-6">
                    <div className="flex gap-4">
                      <Icon className="w-5 h-5 text-primary flex-shrink-0 mt-1" />
                      <div>
                        <h4 className="font-semibold text-foreground mb-1">{feature.title}</h4>
                        <p className="text-sm text-muted-foreground">{feature.desc}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </section>

        {/* Developer API */}
        <section className="mb-20">
          <Card className="bg-gradient-to-r from-primary/5 to-secondary/5">
            <CardHeader>
              <CardTitle>Developer API</CardTitle>
              <CardDescription>
                Build on top of ACCORD with our REST and GraphQL APIs
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                ACCORD provides comprehensive APIs for developers and organizations to integrate awareness data, manage campaigns, and participate in communities.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-lg bg-background border border-border">
                  <h4 className="font-semibold text-foreground mb-2">REST API</h4>
                  <p className="text-xs text-muted-foreground">Standard REST endpoints for all platform operations</p>
                </div>
                <div className="p-4 rounded-lg bg-background border border-border">
                  <h4 className="font-semibold text-foreground mb-2">GraphQL</h4>
                  <p className="text-xs text-muted-foreground">Efficient queries for complex data relationships</p>
                </div>
                <div className="p-4 rounded-lg bg-background border border-border">
                  <h4 className="font-semibold text-foreground mb-2">WebSocket</h4>
                  <p className="text-xs text-muted-foreground">Real-time subscriptions for live data</p>
                </div>
              </div>
              <Button variant="outline" asChild>
                <a href="https://docs.accord.local" target="_blank" rel="noopener noreferrer">
                  View Documentation →
                </a>
              </Button>
            </CardContent>
          </Card>
        </section>

        {/* Call to Action */}
        <section className="text-center space-y-6">
          <h2 className="text-3xl font-bold text-foreground">Ready to Use ACCORD?</h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Join organizations and individuals worldwide making informed decisions and taking action on humanitarian issues.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Button size="lg" asChild>
              <Link href="/auth/sign-up">
                Get Started
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/contact">
                Contact Sales
              </Link>
            </Button>
          </div>
        </section>
      </div>
    </div>
  )
}
