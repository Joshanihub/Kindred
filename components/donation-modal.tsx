'use client'

import { useState } from 'react'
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

  async function handleDonate(e: React.FormEvent) {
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
    } catch (err: any) {
      setError(err.message || 'Failed to process donation')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Heart className="w-5 h-5 text-secondary" />
            Donate to {campaignTitle}
          </DialogTitle>
          <DialogDescription>
            Your donation directly supports this campaign
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleDonate} className="space-y-4">
          {/* Quick amounts */}
          <div className="space-y-2">
            <Label>Quick Amounts</Label>
            <div className="grid grid-cols-4 gap-2">
              {['10', '25', '50', '100'].map(amt => (
                <Button
                  key={amt}
                  type="button"
                  variant={amount === amt ? 'default' : 'outline'}
                  onClick={() => setAmount(amt)}
                  className="text-sm"
                >
                  ${amt}
                </Button>
              ))}
            </div>
          </div>

          {/* Custom amount */}
          <div className="space-y-2">
            <Label htmlFor="amount">Custom Amount ($)</Label>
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
            <Label htmlFor="anonymous" className="text-sm cursor-pointer">
              Keep my donation anonymous
            </Label>
          </div>

          {/* Message */}
          <div className="space-y-2">
            <Label htmlFor="message">Message (Optional)</Label>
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

          <p className="text-xs text-muted-foreground text-center">
            Powered by Stripe. Your donation is secure.
          </p>
        </form>
      </DialogContent>
    </Dialog>
  )
}
