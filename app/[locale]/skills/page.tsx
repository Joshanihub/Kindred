'use client'

import { FormEvent, useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { BookOpen, GraduationCap, Plus, Trophy } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { createClient } from '@/lib/supabase/client'
import { postJsonWithOfflineQueue } from '@/lib/offline-actions'

type SkillClass = {
  id: string
  skill_name: string
  skill_category: string
  description?: string | null
  language_codes?: string[]
  instructor_id: string
  level?: string | null
  max_participants?: number | null
  created_at?: string
}

type Enrollment = {
  id: string
  class_id: string
  completion_status: string
  class?: SkillClass
}

const categories = ['all', 'medical', 'agriculture', 'tech', 'crafts', 'business', 'literacy']

async function getAccessToken() {
  const supabase = createClient()
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}

function splitLanguages(value: FormDataEntryValue | null) {
  return String(value || 'en')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

export default function SkillsPage() {
  const t = useTranslations('skills')
  const common = useTranslations('common')
  const [classes, setClasses] = useState<SkillClass[]>([])
  const [enrollments, setEnrollments] = useState<Enrollment[]>([])
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    fetchClasses()
  }, [selectedCategory])

  useEffect(() => {
    fetchEnrollments()
  }, [])

  async function fetchClasses() {
    setLoading(true)
    try {
      const params = new URLSearchParams({ endpoint: 'classes' })
      if (selectedCategory !== 'all') params.set('category', selectedCategory)
      const response = await fetch(`/api/skills?${params.toString()}`, { cache: 'no-store' })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Failed to load classes')
      setClasses(data.classes || [])
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to load classes')
    } finally {
      setLoading(false)
    }
  }

  async function fetchEnrollments() {
    const token = await getAccessToken().catch(() => null)
    if (!token) return

    const response = await fetch('/api/skills?endpoint=enrollments', {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })
    const data = await response.json()
    if (response.ok) setEnrollments(data.enrollments || [])
  }

  async function createClass(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setMessage('')

    try {
      const token = await getAccessToken()
      if (!token) throw new Error('Sign in before teaching a class.')

      const form = new FormData(event.currentTarget)
      const result = await postJsonWithOfflineQueue('/api/skills', {
        action: 'create_class',
        skill_category: String(form.get('skill_category') || ''),
        skill_name: String(form.get('skill_name') || ''),
        description: String(form.get('description') || ''),
        language_codes: splitLanguages(form.get('language_codes')),
        level: String(form.get('level') || 'beginner'),
        max_participants: form.get('max_participants') ? Number(form.get('max_participants')) : null,
        schedule_json: {
          details: String(form.get('schedule') || ''),
        },
      }, token)

      if (result.queued) {
        setMessage('You are offline. The class was queued and will sync automatically.')
      } else if (!result.response?.ok) {
        throw new Error(result.data.error || 'Failed to create class')
      } else {
        setMessage('Class published.')
      }

      event.currentTarget.reset()
      await fetchClasses()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to create class')
    } finally {
      setSubmitting(false)
    }
  }

  async function enroll(classId: string) {
    setSubmitting(true)
    setMessage('')

    try {
      const token = await getAccessToken()
      if (!token) throw new Error('Sign in before enrolling.')

      const result = await postJsonWithOfflineQueue('/api/skills', {
        action: 'enroll',
        class_id: classId,
      }, token)

      if (result.queued) {
        setMessage('You are offline. Enrollment was queued and will sync automatically.')
      } else if (!result.response?.ok) {
        throw new Error(result.data.error || 'Failed to enroll')
      } else {
        setMessage('Enrollment saved.')
      }

      await fetchEnrollments()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to enroll')
    } finally {
      setSubmitting(false)
    }
  }

  const enrolledClassIds = new Set(enrollments.map((enrollment) => enrollment.class_id))

  return (
    <div className="bg-background p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <div>
          <h1 className="mb-2 flex items-center gap-3 text-4xl font-bold text-foreground">
            <BookOpen className="h-8 w-8" />
            Skills Marketplace
          </h1>
          <p className="text-muted-foreground">
            Free expert classes and peer-to-peer learning for livelihood recovery.
          </p>
        </div>

        {message && <Card className="border-primary/20 bg-primary/5 p-4 text-sm">{message}</Card>}

        <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
          <div className="space-y-6">
            <div className="flex flex-wrap gap-2">
              {categories.map((category) => (
                <Button
                  key={category}
                  onClick={() => setSelectedCategory(category)}
                  variant={selectedCategory === category ? 'default' : 'outline'}
                  className="capitalize"
                >
                  {category}
                </Button>
              ))}
            </div>

            {loading ? (
              <Card className="p-8 text-center text-muted-foreground">Loading classes...</Card>
            ) : classes.length === 0 ? (
              <Card className="p-8 text-center text-muted-foreground">No classes available in this category.</Card>
            ) : (
              <div className="grid gap-6 md:grid-cols-2">
                {classes.map((skillClass) => (
                  <Card key={skillClass.id} className="flex flex-col p-6">
                    <div className="mb-4">
                      <h2 className="text-xl font-bold">{skillClass.skill_name}</h2>
                      <p className="text-xs font-semibold uppercase text-primary">{skillClass.skill_category}</p>
                    </div>
                    <p className="mb-4 flex-grow text-sm text-muted-foreground">{skillClass.description || 'No description provided.'}</p>
                    <div className="mb-4 grid gap-2 text-sm">
                      <span className="flex items-center gap-2">
                        <Trophy className="h-4 w-4 text-blue-600" />
                        {skillClass.level || 'beginner'}
                      </span>
                      <span>Languages: {skillClass.language_codes?.join(', ') || 'en'}</span>
                      {skillClass.max_participants && <span>Max participants: {skillClass.max_participants}</span>}
                    </div>
                    <Button
                      className="w-full"
                      disabled={submitting || enrolledClassIds.has(skillClass.id)}
                      onClick={() => enroll(skillClass.id)}
                    >
                      {enrolledClassIds.has(skillClass.id) ? 'Enrolled' : 'Enroll Now'}
                    </Button>
                  </Card>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-6">
            <Card className="p-6">
              <h2 className="mb-4 flex items-center gap-2 text-xl font-bold">
                <Plus className="h-5 w-5" />
                Teach a class
              </h2>
              <form onSubmit={createClass} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="skill_name">Class name</Label>
                  <Input id="skill_name" name="skill_name" required />
                </div>
                <div className="space-y-2">
                  <Label>Category</Label>
                  <Select name="skill_category" defaultValue="business">
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {categories.filter((category) => category !== 'all').map((category) => (
                        <SelectItem key={category} value={category}>{category}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Level</Label>
                  <Select name="level" defaultValue="beginner">
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="beginner">Beginner</SelectItem>
                      <SelectItem value="intermediate">Intermediate</SelectItem>
                      <SelectItem value="advanced">Advanced</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="language_codes">Languages</Label>
                    <Input id="language_codes" name="language_codes" placeholder="en, ar" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="max_participants">Seats</Label>
                    <Input id="max_participants" name="max_participants" type="number" min="1" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="schedule">Schedule</Label>
                  <Input id="schedule" name="schedule" placeholder="Mondays 14:00 UTC" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description">Description</Label>
                  <Textarea id="description" name="description" />
                </div>
                <Button type="submit" className="w-full" disabled={submitting}>
                  Publish Class
                </Button>
              </form>
            </Card>

            <Card className="p-6">
              <h2 className="mb-4 flex items-center gap-2 text-xl font-bold">
                <GraduationCap className="h-5 w-5" />
                My enrollments
              </h2>
              {enrollments.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sign in to track your enrollments.</p>
              ) : (
                <div className="space-y-3">
                  {enrollments.map((enrollment) => (
                    <div key={enrollment.id} className="rounded-md border p-3">
                      <p className="font-semibold">{enrollment.class?.skill_name || enrollment.class_id}</p>
                      <p className="text-xs uppercase text-muted-foreground">{enrollment.completion_status}</p>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}
