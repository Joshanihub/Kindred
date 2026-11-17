'use client'

import { FormEvent, useCallback, useEffect, useState } from 'react'
import { BookOpen, GraduationCap, Plus, Trophy } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { getSession } from '@/lib/auth'
import { postJsonWithOfflineQueue } from '@/lib/offline-actions'
import { TranslatedText } from '@/components/translated-text'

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
  const session = await getSession()
  return session?.access_token ?? null
}

function splitLanguages(value: string | File | null) {
  return String(value || 'en')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

export default function SkillsPage() {
  const [classes, setClasses] = useState<SkillClass[]>([])
  const [enrollments, setEnrollments] = useState<Enrollment[]>([])
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState('')

  const fetchClasses = useCallback(async (): Promise<SkillClass[]> => {
    const params = new URLSearchParams({ endpoint: 'classes' })
    if (selectedCategory !== 'all') params.set('category', selectedCategory)
    const response = await fetch(`/api/skills?${params.toString()}`, { cache: 'no-store' })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Failed to load classes')
    return data.classes || []
  }, [selectedCategory])

  useEffect(() => {
    let active = true
    void fetchClasses()
      .then((items) => {
        if (active) setClasses(items)
      })
      .catch((error: unknown) => {
        if (active) setMessage(error instanceof Error ? error.message : 'Failed to load classes')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [fetchClasses])

  const fetchEnrollments = useCallback(async () => {
    const token = await getAccessToken()
    if (!token) return []

    const response = await fetch('/api/skills?endpoint=enrollments', {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Failed to load enrollments')
    return data.enrollments || []
  }, [])

  useEffect(() => {
    let active = true
    void fetchEnrollments()
      .then((items) => {
        if (active) setEnrollments(items)
      })
      .catch((error: unknown) => {
        if (active) setMessage(error instanceof Error ? error.message : 'Failed to load enrollments')
      })

    return () => {
      active = false
    }
  }, [fetchEnrollments])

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
      setClasses(await fetchClasses())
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

      setEnrollments(await fetchEnrollments())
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
            <BookOpen className="h-8 w-8" /><TranslatedText messageKey="ui_text.text_566227966c92" /></h1>
          <p className="text-muted-foreground"><TranslatedText messageKey="ui_text.text_500f09b1c54e" /></p>
        </div>

        {message && <Card className="border-primary/20 bg-primary/5 p-4 text-sm">{message}</Card>}

        <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
          <div className="space-y-6">
            <div className="flex flex-wrap gap-2">
              {categories.map((category) => (
                <Button
                  key={category}
                  onClick={() => {
                    if (category === selectedCategory) return
                    setLoading(true)
                    setSelectedCategory(category)
                  }}
                  variant={selectedCategory === category ? 'default' : 'outline'}
                  className="capitalize"
                >
                  {category}
                </Button>
              ))}
            </div>

            {loading ? (
              <Card className="p-8 text-center text-muted-foreground"><TranslatedText messageKey="ui_text.text_449e2a9f1319" /></Card>
            ) : classes.length === 0 ? (
              <Card className="p-8 text-center text-muted-foreground"><TranslatedText messageKey="ui_text.text_8fb634ed9e94" /></Card>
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
                      <span><TranslatedText messageKey="ui_text.text_a376b499edd5" />{skillClass.language_codes?.join(', ') || 'en'}</span>
                      {skillClass.max_participants && <span><TranslatedText messageKey="ui_text.text_0291dcaea861" />{skillClass.max_participants}</span>}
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
                <Plus className="h-5 w-5" /><TranslatedText messageKey="ui_text.text_bdb27df25e2d" /></h2>
              <form onSubmit={createClass} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="skill_name"><TranslatedText messageKey="ui_text.text_59d7bbe00f3d" /></Label>
                  <Input id="skill_name" name="skill_name" required />
                </div>
                <div className="space-y-2">
                  <Label><TranslatedText messageKey="ui_text.text_a3c686e711e4" /></Label>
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
                  <Label><TranslatedText messageKey="skills.level" /></Label>
                  <Select name="level" defaultValue="beginner">
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="beginner"><TranslatedText messageKey="translations.beginner" /></SelectItem>
                      <SelectItem value="intermediate"><TranslatedText messageKey="translations.intermediate" /></SelectItem>
                      <SelectItem value="advanced"><TranslatedText messageKey="translations.advanced" /></SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="language_codes"><TranslatedText messageKey="mentor.languages" /></Label>
                    <Input id="language_codes" name="language_codes" placeholder="en, ar" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="max_participants"><TranslatedText messageKey="ui_text.text_692aab502737" /></Label>
                    <Input id="max_participants" name="max_participants" type="number" min="1" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="schedule"><TranslatedText messageKey="ui_text.text_0a8adac9d6d5" /></Label>
                  <Input id="schedule" name="schedule" placeholder="Mondays 14:00 UTC" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description"><TranslatedText messageKey="common.description" /></Label>
                  <Textarea id="description" name="description" />
                </div>
                <Button type="submit" className="w-full" disabled={submitting}><TranslatedText messageKey="ui_text.text_597e1ce9ca5d" /></Button>
              </form>
            </Card>

            <Card className="p-6">
              <h2 className="mb-4 flex items-center gap-2 text-xl font-bold">
                <GraduationCap className="h-5 w-5" /><TranslatedText messageKey="ui_text.text_2be5fd27f50b" /></h2>
              {enrollments.length === 0 ? (
                <p className="text-sm text-muted-foreground"><TranslatedText messageKey="ui_text.text_19542f4e2353" /></p>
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
