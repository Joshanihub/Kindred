'use client'

import { type FormEvent, useState } from 'react'
import { Heart } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Textarea } from '@/components/ui/textarea'
import { TranslatedText } from '@/components/translated-text'

interface DonationModalProps {
  campaignId: string
  campaignTitle: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function DonationModal({
  campaignId,
  campaignTitle,
  open,
  onOpenChange,
}: DonationModalProps) {
  const [amount, setAmount] = useState('25')
  const [anonymous, setAnonymous] = useState(false)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleDonate(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const response = await fetch('/api/donations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          campaignId,
          amount: parseFloat(amount),
          anonymous,
          message,
          userId: null, // Will be set by backend if user is authenticated
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to process donation')
      }

      const data = await response.json()

      // Redirect to Stripe payment (would use Stripe Elements in production)
      // For now, just show success
      console.log('Donation created:', data)
      onOpenChange(false)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to process donation')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Heart className="w-5 h-5 text-secondary" /><TranslatedText messageKey="ui_text.text_e87bb2b234ec" />{campaignTitle}
          </DialogTitle>
          <DialogDescription><TranslatedText messageKey="ui_text.text_dc1c0e4f49d5" /></DialogDescription>
        </DialogHeader>

        <form onSubmit={handleDonate} className="space-y-4">
          {/* Quick amounts */}
          <div className="space-y-2">
            <Label><TranslatedText messageKey="ui_text.text_d6b2889a1ee2" /></Label>
            <div className="grid grid-cols-4 gap-2">
              {['10', '25', '50', '100'].map(amt => (
                <Button
                  key={amt}
                  type="button"
                  variant={amount === amt ? 'default' : 'outline'}
                  onClick={() => setAmount(amt)}
                  className="text-sm"
                ><TranslatedText messageKey="ui_text.text_3cdf2936da2f" />{amt}
                </Button>
              ))}
            </div>
          </div>

          {/* Custom amount */}
          <div className="space-y-2">
            <Label htmlFor="amount"><TranslatedText messageKey="ui_text.text_990df7f0c3a4" /></Label>
            <Input
              id="amount"
              type="number"
              min="1"
              step="0.01"
              placeholder="50.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>

          {/* Anonymous checkbox */}
          <div className="flex items-center gap-2">
            <Checkbox
              id="anonymous"
              checked={anonymous}
              onCheckedChange={(checked) => setAnonymous(checked as boolean)}
            />
            <Label htmlFor="anonymous" className="text-sm cursor-pointer"><TranslatedText messageKey="ui_text.text_1e1ede1857ae" /></Label>
          </div>

          {/* Message */}
          <div className="space-y-2">
            <Label htmlFor="message"><TranslatedText messageKey="donate.message_optional" /></Label>
            <Textarea
              id="message"
              placeholder="Leave a message of support..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="resize-none"
              rows={3}
            />
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
              {error}
            </div>
          )}

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? 'Processing...' : `Donate $${amount}`}
          </Button>

          <p className="text-xs text-muted-foreground text-center"><TranslatedText messageKey="ui_text.text_2959d77e8404" /></p>
        </form>
      </DialogContent>
    </Dialog>
  )
}
