'use client'

import Link from 'next/link'
import { Heart } from 'lucide-react'

export function Footer() {
  return (
    <footer className="border-t border-border bg-card">
      <div className="container mx-auto px-4 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
          {/* Brand */}
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                <Heart className="w-5 h-5 text-primary-foreground" />
              </div>
              <span className="font-bold text-lg text-foreground">ACCORD</span>
            </div>
            <p className="text-sm text-muted-foreground">
              Informed. Connected. Doing Something Real.
            </p>
          </div>

          {/* Platform */}
          <div className="flex flex-col gap-3">
            <h3 className="font-semibold text-foreground">Platform</h3>
            <Link href="/awareness" className="text-sm text-muted-foreground hover:text-primary transition-colors">
              Daily Awareness
            </Link>
            <Link href="/campaigns" className="text-sm text-muted-foreground hover:text-primary transition-colors">
              Campaigns
            </Link>
            <Link href="/volunteer" className="text-sm text-muted-foreground hover:text-primary transition-colors">
              Volunteer
            </Link>
            <Link href="/community" className="text-sm text-muted-foreground hover:text-primary transition-colors">
              Community
            </Link>
          </div>

          {/* Resources */}
          <div className="flex flex-col gap-3">
            <h3 className="font-semibold text-foreground">Resources</h3>
            <Link href="/about" className="text-sm text-muted-foreground hover:text-primary transition-colors">
              About
            </Link>
            <Link href="/privacy" className="text-sm text-muted-foreground hover:text-primary transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms" className="text-sm text-muted-foreground hover:text-primary transition-colors">
              Terms of Service
            </Link>
            <Link href="/contact" className="text-sm text-muted-foreground hover:text-primary transition-colors">
              Contact
            </Link>
          </div>

          {/* Connect */}
          <div className="flex flex-col gap-3">
            <h3 className="font-semibold text-foreground">Connect</h3>
            <a href="https://twitter.com" target="_blank" rel="noopener noreferrer" className="text-sm text-muted-foreground hover:text-primary transition-colors">
              Twitter
            </a>
            <a href="https://instagram.com" target="_blank" rel="noopener noreferrer" className="text-sm text-muted-foreground hover:text-primary transition-colors">
              Instagram
            </a>
            <a href="https://facebook.com" target="_blank" rel="noopener noreferrer" className="text-sm text-muted-foreground hover:text-primary transition-colors">
              Facebook
            </a>
            <a href="https://linkedin.com" target="_blank" rel="noopener noreferrer" className="text-sm text-muted-foreground hover:text-primary transition-colors">
              LinkedIn
            </a>
          </div>
        </div>

        <div className="border-t border-border pt-8 text-center">
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} ACCORD. Building humanitarian awareness globally.
          </p>
        </div>
      </div>
    </footer>
  )
}
