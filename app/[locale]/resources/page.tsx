'use client'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { 
  BookOpen, 
  Video, 
  FileText,
  Users,
  Lightbulb,
  Download,
  ExternalLink,
  Github,
  Mail
} from 'lucide-react'
import Link from 'next/link'

export default function ResourcesPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Hero */}
      <section className="bg-gradient-to-r from-primary/10 via-accent/10 to-secondary/10 border-b border-border py-16">
        <div className="container mx-auto px-4">
          <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-3">
            Resources & Learning
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl">
            Everything you need to get the most out of ACCORD—guides, APIs, toolkits, and community support.
          </p>
        </div>
      </section>

      <div className="flex-1 container mx-auto px-4 py-16">
        {/* Quick Navigation */}
        <section className="mb-20">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {[
              { icon: BookOpen, label: 'Documentation', href: '#docs' },
              { icon: Video, label: 'Tutorials', href: '#tutorials' },
              { icon: Github, label: 'Open Source', href: '#opensource' },
              { icon: Users, label: 'Community', href: '#community' },
            ].map((item, idx) => {
              const Icon = item.icon
              return (
                <Button key={idx} variant="outline" asChild className="h-auto py-6 flex flex-col gap-2">
                  <a href={item.href}>
                    <Icon className="w-6 h-6" />
                    <span>{item.label}</span>
                  </a>
                </Button>
              )
            })}
          </div>
        </section>

        {/* Documentation Section */}
        <section id="docs" className="mb-20 scroll-mt-12">
          <h2 className="text-3xl font-bold text-foreground mb-8">Documentation</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
            <Card className="hover:border-primary transition-colors">
              <CardHeader>
                <div className="flex items-center gap-2 mb-4">
                  <BookOpen className="w-5 h-5 text-primary" />
                  <CardTitle>Getting Started</CardTitle>
                </div>
                <CardDescription>
                  New to ACCORD? Start here.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2 text-sm">
                  <p className="text-muted-foreground">
                    Learn the basics of ACCORD and how to create an account, navigate the platform, and take your first action.
                  </p>
                  <ul className="space-y-1 text-muted-foreground">
                    <li>• Creating your account</li>
                    <li>• Platform navigation</li>
                    <li>• Making your first donation</li>
                    <li>• Joining communities</li>
                  </ul>
                </div>
                <Button variant="outline" className="w-full" asChild>
                  <a href="https://docs.accord.local/getting-started" target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="w-4 h-4 mr-2" />
                    Read Guide
                  </a>
                </Button>
              </CardContent>
            </Card>

            <Card className="hover:border-secondary transition-colors">
              <CardHeader>
                <div className="flex items-center gap-2 mb-4">
                  <FileText className="w-5 h-5 text-secondary" />
                  <CardTitle>API Reference</CardTitle>
                </div>
                <CardDescription>
                  For developers building with ACCORD.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2 text-sm">
                  <p className="text-muted-foreground">
                    Complete API documentation for REST, GraphQL, and WebSocket endpoints.
                  </p>
                  <ul className="space-y-1 text-muted-foreground">
                    <li>• REST API endpoints</li>
                    <li>• GraphQL schema</li>
                    <li>• Authentication flows</li>
                    <li>• Rate limiting</li>
                  </ul>
                </div>
                <Button variant="outline" className="w-full" asChild>
                  <a href="https://api.accord.local/docs" target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="w-4 h-4 mr-2" />
                    View Docs
                  </a>
                </Button>
              </CardContent>
            </Card>

            <Card className="hover:border-accent transition-colors">
              <CardHeader>
                <div className="flex items-center gap-2 mb-4">
                  <FileText className="w-5 h-5 text-accent" />
                  <CardTitle>Content Guidelines</CardTitle>
                </div>
                <CardDescription>
                  Best practices for campaigns and communities.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2 text-sm">
                  <p className="text-muted-foreground">
                    How to create compelling campaign descriptions, community guidelines, and moderation standards.
                  </p>
                  <ul className="space-y-1 text-muted-foreground">
                    <li>• Writing effective campaigns</li>
                    <li>• Community moderation</li>
                    <li>• Verification standards</li>
                    <li>• Accessibility checklist</li>
                  </ul>
                </div>
                <Button variant="outline" className="w-full" asChild>
                  <a href="https://docs.accord.local/guidelines" target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="w-4 h-4 mr-2" />
                    Learn More
                  </a>
                </Button>
              </CardContent>
            </Card>

            <Card className="hover:border-primary transition-colors">
              <CardHeader>
                <div className="flex items-center gap-2 mb-4">
                  <FileText className="w-5 h-5 text-primary" />
                  <CardTitle>FAQ</CardTitle>
                </div>
                <CardDescription>
                  Frequently asked questions and troubleshooting.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2 text-sm">
                  <p className="text-muted-foreground">
                    Quick answers to common questions about donations, privacy, security, and more.
                  </p>
                  <ul className="space-y-1 text-muted-foreground">
                    <li>• How donations work</li>
                    <li>• Privacy & security</li>
                    <li>• Account management</li>
                    <li>• Reporting issues</li>
                  </ul>
                </div>
                <Button variant="outline" className="w-full" asChild>
                  <a href="https://docs.accord.local/faq" target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="w-4 h-4 mr-2" />
                    Browse FAQ
                  </a>
                </Button>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Tutorials */}
        <section id="tutorials" className="mb-20 scroll-mt-12">
          <h2 className="text-3xl font-bold text-foreground mb-8">Video Tutorials</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { title: 'Donating to Campaigns', duration: '5 min', slug: 'donate-campaigns' },
              { title: 'Finding Volunteer Opportunities', duration: '3 min', slug: 'volunteer-guide' },
              { title: 'Navigating Communities', duration: '4 min', slug: 'communities-guide' },
              { title: 'Setting up Notifications', duration: '2 min', slug: 'notifications-setup' },
              { title: 'Verifying Campaign Information', duration: '6 min', slug: 'verification-guide' },
              { title: 'Using the API', duration: '15 min', slug: 'api-tutorial' },
            ].map((tutorial, idx) => (
              <Card key={idx} className="hover:border-secondary transition-colors">
                <CardContent className="pt-6">
                  <div className="space-y-4">
                    <div className="aspect-video bg-muted rounded-lg flex items-center justify-center">
                      <Video className="w-8 h-8 text-muted-foreground" />
                    </div>
                    <div>
                      <h4 className="font-semibold text-foreground">{tutorial.title}</h4>
                      <p className="text-xs text-muted-foreground mt-1">{tutorial.duration}</p>
                    </div>
                    <Button variant="outline" className="w-full" asChild>
                      <a href={`https://youtube.accord.local/${tutorial.slug}`} target="_blank" rel="noopener noreferrer">
                        <Video className="w-4 h-4 mr-2" />
                        Watch
                      </a>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Open Source */}
        <section id="opensource" className="mb-20 scroll-mt-12">
          <h2 className="text-3xl font-bold text-foreground mb-8">Open Source</h2>
          
          <Card className="bg-gradient-to-r from-primary/5 to-secondary/5 mb-8">
            <CardHeader>
              <CardTitle>ACCORD is Open Source</CardTitle>
              <CardDescription>
                Contribute to our mission or build your own features
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                ACCORD is committed to transparency and community-driven development. Our core platform code is open source and available on GitHub. Contribute features, report bugs, or fork the project for your own use.
              </p>
              <Button variant="outline" asChild>
                <a href="https://github.com/accord/accord" target="_blank" rel="noopener noreferrer">
                  <Github className="w-4 h-4 mr-2" />
                  View on GitHub
                </a>
              </Button>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Main Repository</CardTitle>
                <CardDescription>Core platform code</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p className="text-muted-foreground">
                  The main ACCORD platform built with Next.js, React, and Supabase.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="secondary">TypeScript</Badge>
                  <Badge variant="secondary">React</Badge>
                  <Badge variant="secondary">Supabase</Badge>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Contributing</CardTitle>
                <CardDescription>Join the development</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p className="text-muted-foreground">
                  Read our contribution guidelines and get started with development setup.
                </p>
                <Button variant="outline" className="w-full" asChild>
                  <a href="https://github.com/accord/accord/blob/main/CONTRIBUTING.md" target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="w-4 h-4 mr-2" />
                    Contributing Guide
                  </a>
                </Button>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Community & Support */}
        <section id="community" className="mb-20 scroll-mt-12">
          <h2 className="text-3xl font-bold text-foreground mb-8">Community & Support</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2 mb-4">
                  <Users className="w-5 h-5 text-primary" />
                  <CardTitle>Community Forum</CardTitle>
                </div>
                <CardDescription>
                  Connect with other ACCORD users
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Join discussions, ask questions, and share experiences with other ACCORD users.
                </p>
                <Button variant="outline" className="w-full" asChild>
                  <a href="https://community.accord.local" target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="w-4 h-4 mr-2" />
                    Visit Forum
                  </a>
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center gap-2 mb-4">
                  <Mail className="w-5 h-5 text-secondary" />
                  <CardTitle>Contact Support</CardTitle>
                </div>
                <CardDescription>
                  Get help from our team
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  For urgent issues or specific support needs, reach out to our support team.
                </p>
                <Button variant="outline" className="w-full" asChild>
                  <Link href="/contact">
                    <Mail className="w-4 h-4 mr-2" />
                    Contact Us
                  </Link>
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center gap-2 mb-4">
                  <Lightbulb className="w-5 h-5 text-accent" />
                  <CardTitle>Feature Requests</CardTitle>
                </div>
                <CardDescription>
                  Help shape ACCORD's future
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Suggest new features and vote on ideas from the community.
                </p>
                <Button variant="outline" className="w-full" asChild>
                  <a href="https://feedback.accord.local" target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="w-4 h-4 mr-2" />
                    Submit Feedback
                  </a>
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center gap-2 mb-4">
                  <Download className="w-5 h-5 text-primary" />
                  <CardTitle>Downloads</CardTitle>
                </div>
                <CardDescription>
                  Resources and toolkits
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Download brand guidelines, promotional materials, and technical documentation.
                </p>
                <Button variant="outline" className="w-full" asChild>
                  <a href="https://resources.accord.local/downloads" target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="w-4 h-4 mr-2" />
                    Browse Downloads
                  </a>
                </Button>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Additional Resources */}
        <section className="mb-12">
          <h2 className="text-3xl font-bold text-foreground mb-8">Additional Resources</h2>
          
          <Card>
            <CardHeader>
              <CardTitle>For Partners & Organizations</CardTitle>
              <CardDescription>
                Resources for organizations partnering with ACCORD
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <h4 className="font-semibold text-foreground">For NGOs & Nonprofits</h4>
                  <ul className="space-y-1 text-sm text-muted-foreground">
                    <li>• Partnership requirements</li>
                    <li>• Campaign submission process</li>
                    <li>• Impact reporting templates</li>
                    <li>• Funding guidelines</li>
                  </ul>
                  <Button variant="outline" className="mt-4 w-full" asChild>
                    <a href="https://docs.accord.local/partners/ngo" target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="w-4 h-4 mr-2" />
                      Learn More
                    </a>
                  </Button>
                </div>
                <div className="space-y-2">
                  <h4 className="font-semibold text-foreground">For Developers</h4>
                  <ul className="space-y-1 text-sm text-muted-foreground">
                    <li>• SDK documentation</li>
                    <li>• Integration examples</li>
                    <li>• Testing guidelines</li>
                    <li>• Deployment guides</li>
                  </ul>
                  <Button variant="outline" className="mt-4 w-full" asChild>
                    <a href="https://docs.accord.local/developers" target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="w-4 h-4 mr-2" />
                      Learn More
                    </a>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* CTA */}
        <section className="text-center space-y-6 py-12 border-t border-border">
          <h2 className="text-2xl font-bold text-foreground">Need Help?</h2>
          <p className="text-muted-foreground max-w-lg mx-auto">
            Can't find what you're looking for? Our support team is here to help.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Button asChild>
              <a href="https://docs.accord.local/support" target="_blank" rel="noopener noreferrer">
                Visit Support Center
              </a>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/contact">
                Contact Us
              </Link>
            </Button>
          </div>
        </section>
      </div>
    </div>
  )
}
