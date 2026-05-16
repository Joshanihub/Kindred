'use client'

import { Card, CardContent } from '@/components/ui/card'
import { Heart, Shield, Globe, Users, Target, ShieldCheck } from 'lucide-react'

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Hero */}
      <section className="py-24 border-b">
        <div className="container mx-auto px-4 text-center space-y-6">
          <Badge variant="outline" className="px-4 py-1 text-primary border-primary/20 bg-primary/5">Our Mission</Badge>
          <h1 className="text-4xl md:text-6xl font-bold tracking-tight">Informed. Connected. Doing Something Real.</h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            ACCORD is a global humanitarian operating system designed to bridge the gap between awareness and verified action.
          </p>
        </div>
      </section>

      {/* Philosophy */}
      <section className="py-24">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-16 items-center">
            <div className="space-y-6">
              <h2 className="text-3xl font-bold">Why ACCORD?</h2>
              <p className="text-muted-foreground leading-relaxed">
                In a world of fragmented information and opaque aid systems, we believe in radical transparency. ACCORD was founded on the principle that humanitarian action should be as efficient as a modern tech platform and as safe as a local community.
              </p>
              <p className="text-muted-foreground leading-relaxed">
                We don't just show you the news; we provide the verified channels to help, whether through direct financial support, physical volunteering, or professional skills.
              </p>
              <div className="grid grid-cols-2 gap-4 pt-4">
                <div className="space-y-1">
                  <p className="text-3xl font-bold text-primary">100%</p>
                  <p className="text-xs text-muted-foreground uppercase tracking-widest">Verified Partners</p>
                </div>
                <div className="space-y-1">
                  <p className="text-3xl font-bold text-secondary">$0</p>
                  <p className="text-xs text-muted-foreground uppercase tracking-widest">Platform Fees on Aid</p>
                </div>
              </div>
            </div>
            <div className="bg-muted rounded-3xl aspect-video flex items-center justify-center p-12 overflow-hidden relative">
              <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-accent/10" />
              <Heart className="w-32 h-32 text-primary/20 animate-pulse" />
            </div>
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="py-24 bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold">Our Core Values</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              { icon: ShieldCheck, title: 'Integrity First', text: 'We verify every campaign and partner through a multi-stage audit process.' },
              { icon: Globe, title: 'Global Solidarity', text: 'Human rights and humanitarian needs transcend borders and politics.' },
              { icon: Users, title: 'Safe Organizing', text: 'We prioritize the privacy and security of our members in sensitive regions.' }
            ].map((value, i) => (
              <Card key={i} className="border-none shadow-sm">
                <CardContent className="pt-6 text-center space-y-4">
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
                    <value.icon className="w-6 h-6 text-primary" />
                  </div>
                  <h3 className="text-xl font-bold">{value.title}</h3>
                  <p className="text-sm text-muted-foreground">{value.text}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}

import { Badge } from '@/components/ui/badge'
