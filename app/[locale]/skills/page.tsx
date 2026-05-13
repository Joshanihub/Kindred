'use client'

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { BookOpen, Users, Trophy, Plus } from 'lucide-react'

interface SkillClass {
  id: string
  skill_name: string
  skill_category: string
  description: string
  instructor_id: string
  level: string
}

export default function SkillsPage() {
  const t = useTranslations()
  const [classes, setClasses] = useState<SkillClass[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedCategory, setSelectedCategory] = useState<string>('all')

  const categories = [
    'all',
    'medical',
    'agriculture',
    'tech',
    'crafts',
    'business',
    'literacy'
  ]

  useEffect(() => {
    fetchClasses()
  }, [selectedCategory])

  async function fetchClasses() {
    try {
      setLoading(true)
      const query = selectedCategory !== 'all' ? `?category=${selectedCategory}` : ''
      const response = await fetch(`/api/skills?endpoint=classes${query ? '&' + query : ''}`)
      const data = await response.json()
      setClasses(data.classes || [])
    } catch (error) {
      console.error('Failed to fetch classes:', error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-foreground flex items-center gap-3 mb-2">
            <BookOpen className="w-8 h-8" />
            Skills Marketplace
          </h1>
          <p className="text-muted-foreground">
            Free expert classes and peer-to-peer learning for livelihood recovery
          </p>
        </div>

        {/* Action Button */}
        <Button className="mb-8 gap-2">
          <Plus className="w-4 h-4" />
          Teach a Class
        </Button>

        {/* Category Filter */}
        <div className="flex gap-2 mb-8 flex-wrap">
          {categories.map((cat) => (
            <Button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              variant={selectedCategory === cat ? 'default' : 'outline'}
              className="capitalize"
            >
              {cat}
            </Button>
          ))}
        </div>

        {/* Classes Grid */}
        {loading ? (
          <div className="flex justify-center h-64">
            <p className="text-muted-foreground">Loading classes...</p>
          </div>
        ) : classes.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="text-muted-foreground">No classes available in this category</p>
          </Card>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {classes.map((skillClass) => (
              <Card key={skillClass.id} className="p-6 hover:shadow-lg transition flex flex-col">
                <div className="mb-4">
                  <h3 className="text-xl font-bold mb-1">{skillClass.skill_name}</h3>
                  <p className="text-xs font-semibold text-primary">
                    {skillClass.skill_category.toUpperCase()}
                  </p>
                </div>

                <p className="text-sm text-foreground mb-4 flex-grow">
                  {skillClass.description}
                </p>

                <div className="mb-4 p-3 bg-blue-50 rounded-lg flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-blue-600" />
                  <span className="text-sm font-semibold text-blue-900 capitalize">
                    {skillClass.level}
                  </span>
                </div>

                <Button className="w-full">Enroll Now</Button>
              </Card>
            ))}
          </div>
        )}

        {/* Info Section */}
        <Card className="p-6 mt-8 bg-primary/5 border-primary/20">
          <h3 className="text-lg font-bold mb-3 flex items-center gap-2">
            <Users className="w-5 h-5" />
            Why Skills Matter
          </h3>
          <ul className="text-sm space-y-2 text-muted-foreground">
            <li>• Learn income-generating skills from experts</li>
            <li>• Rebuild livelihoods after displacement</li>
            <li>• Share knowledge with your community</li>
            <li>• Earn certificates for job opportunities</li>
            <li>• Completely free for humanitarian crises</li>
          </ul>
        </Card>
      </div>
    </div>
  )
}
