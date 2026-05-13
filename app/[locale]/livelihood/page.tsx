'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Briefcase, Users, Wrench, TrendingUp } from 'lucide-react'

export default function LivelihoodPage() {
  const t = useTranslations()
  const [tab, setTab] = useState<'overview' | 'business' | 'mentors' | 'equipment'>('overview')

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-foreground flex items-center gap-3 mb-2">
            <TrendingUp className="w-8 h-8 text-green-600" />
            Livelihood Recovery Program
          </h1>
          <p className="text-muted-foreground">
            Rebuild your income. Start a business. Access tools and mentorship.
          </p>
        </div>

        {/* Overview Cards */}
        <div className="grid gap-4 md:grid-cols-4 mb-8">
          <Card className="p-6">
            <h3 className="text-2xl font-bold text-green-600 mb-2">$50k+</h3>
            <p className="text-sm text-muted-foreground">Microfinance Available</p>
          </Card>
          <Card className="p-6">
            <h3 className="text-2xl font-bold text-blue-600 mb-2">200+</h3>
            <p className="text-sm text-muted-foreground">Mentors Ready to Help</p>
          </Card>
          <Card className="p-6">
            <h3 className="text-2xl font-bold text-purple-600 mb-2">500+</h3>
            <p className="text-sm text-muted-foreground">Tools in Lending Library</p>
          </Card>
          <Card className="p-6">
            <h3 className="text-2xl font-bold text-orange-600 mb-2">90%</h3>
            <p className="text-sm text-muted-foreground">Success Rate</p>
          </Card>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-8 flex-wrap">
          <Button
            onClick={() => setTab('overview')}
            variant={tab === 'overview' ? 'default' : 'outline'}
          >
            How It Works
          </Button>
          <Button
            onClick={() => setTab('business')}
            variant={tab === 'business' ? 'default' : 'outline'}
            className="gap-2"
          >
            <Briefcase className="w-4 h-4" />
            Start Business
          </Button>
          <Button
            onClick={() => setTab('mentors')}
            variant={tab === 'mentors' ? 'default' : 'outline'}
            className="gap-2"
          >
            <Users className="w-4 h-4" />
            Find Mentors
          </Button>
          <Button
            onClick={() => setTab('equipment')}
            variant={tab === 'equipment' ? 'default' : 'outline'}
            className="gap-2"
          >
            <Wrench className="w-4 h-4" />
            Borrow Tools
          </Button>
        </div>

        {/* Content */}
        {tab === 'overview' && (
          <div className="space-y-4">
            <Card className="p-6">
              <h2 className="text-2xl font-bold mb-4">The 4-Step Process</h2>
              <ol className="space-y-4">
                <li className="flex gap-4">
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold">
                    1
                  </div>
                  <div>
                    <h3 className="font-bold">Plan Your Business</h3>
                    <p className="text-sm text-muted-foreground">
                      Tell us your business idea, skills, and goals
                    </p>
                  </div>
                </li>
                <li className="flex gap-4">
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold">
                    2
                  </div>
                  <div>
                    <h3 className="font-bold">Get Matched with Mentor</h3>
                    <p className="text-sm text-muted-foreground">
                      Work with someone who built a successful business in your field
                    </p>
                  </div>
                </li>
                <li className="flex gap-4">
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold">
                    3
                  </div>
                  <div>
                    <h3 className="font-bold">Secure Funding & Tools</h3>
                    <p className="text-sm text-muted-foreground">
                      Access microfinance (up to $5,000) and borrow equipment
                    </p>
                  </div>
                </li>
                <li className="flex gap-4">
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold">
                    4
                  </div>
                  <div>
                    <h3 className="font-bold">Launch & Grow</h3>
                    <p className="text-sm text-muted-foreground">
                      Start generating income. Ongoing support available
                    </p>
                  </div>
                </li>
              </ol>
            </Card>
          </div>
        )}

        {tab === 'business' && (
          <div className="space-y-4">
            <Button className="w-full gap-2 h-12 text-lg">
              <Briefcase className="w-5 h-5" />
              Register My Business Idea
            </Button>
            <Card className="p-6">
              <h3 className="font-bold mb-3">Popular Business Types</h3>
              <div className="grid gap-3 md:grid-cols-2">
                {[
                  'Farming/Agriculture',
                  'Retail/Shop',
                  'Crafts/Textiles',
                  'Food Business',
                  'Services',
                  'Manufacturing'
                ].map((type) => (
                  <div key={type} className="p-3 border rounded hover:bg-accent cursor-pointer">
                    {type}
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )}

        {tab === 'mentors' && (
          <div className="space-y-4">
            <Card className="p-6">
              <h3 className="font-bold mb-4">Available Mentors</h3>
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <Card key={i} className="p-4 flex justify-between items-start">
                    <div>
                      <h4 className="font-bold">Mentor #{i}</h4>
                      <p className="text-sm text-muted-foreground">
                        Specializes in agriculture, successful in 5 countries
                      </p>
                    </div>
                    <Button size="sm">Connect</Button>
                  </Card>
                ))}
              </div>
            </Card>
          </div>
        )}

        {tab === 'equipment' && (
          <div className="space-y-4">
            <Card className="p-6">
              <h3 className="font-bold mb-4">Equipment Available to Borrow</h3>
              <div className="grid gap-3 md:grid-cols-2">
                {[
                  'Farming tools',
                  'Sewing machines',
                  'Cooking equipment',
                  'Carpentry tools',
                  'Water pump',
                  'Solar panels'
                ].map((item) => (
                  <Card key={item} className="p-4 flex justify-between items-center">
                    <span>{item}</span>
                    <Button size="sm">Borrow</Button>
                  </Card>
                ))}
              </div>
            </Card>
          </div>
        )}

        {/* Success Stories */}
        <Card className="p-6 mt-8 bg-green-50 border-green-200">
          <h3 className="text-lg font-bold mb-3 text-green-900">Success Story</h3>
          <p className="text-sm text-green-800">
            &quot;I started a vegetable business with mentorship and a $2,000 loan. Now I employ 4 people and support my family.&quot;
            <br />
            <span className="font-semibold">— Amara, Zimbabwe</span>
          </p>
        </Card>
      </div>
    </div>
  )
}
