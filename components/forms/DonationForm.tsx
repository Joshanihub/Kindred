'use client';

import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Form7States } from './FormStates';
import { FormInput } from '../ui/FormInput';
import { Button } from '../ui/button';

const donationSchema = z.object({
  amount: z.coerce.number().min(1, 'Amount must be greater than 0'),
  email: z.string().email('Invalid email address'),
  name: z.string().min(2, 'Name must be at least 2 characters'),
  isRecurring: z.boolean().default(false),
});

type DonationData = z.infer<typeof donationSchema>;

export function DonationForm({ onSuccess }: { onSuccess?: () => void }) {
  const t = useTranslations();
  
  const { register, handleSubmit, formState: { errors, isValid } } = useForm<DonationData>({
    resolver: zodResolver(donationSchema),
    mode: 'onBlur',
    defaultValues: {
      amount: 50,
      isRecurring: false,
    }
  });

  const onSubmit = async (data: DonationData) => {
    const response = await fetch('/api/donations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      throw new Error(t('common.submit_failed') || 'Donation failed. Please try again.');
    }

    onSuccess?.();
  };

  return (
    <Form7States<DonationData> onSubmit={onSubmit}>
      <div className="space-y-6 max-w-md bg-white p-6 rounded-xl border shadow-sm">
        <h3 className="text-xl font-semibold mb-4 text-slate-800">{t('donations.title') || 'Make a Donation'}</h3>

        <FormInput
          label={t('donations.amount') || 'Amount ($)'}
          type="number"
          min="1"
          {...register('amount')}
          error={errors.amount?.message}
          required
        />

        <FormInput
          label={t('auth.email') || 'Email'}
          type="email"
          {...register('email')}
          error={errors.email?.message}
          required
        />

        <FormInput
          label={t('auth.full_name_label') || 'Full Name'}
          type="text"
          {...register('name')}
          error={errors.name?.message}
          required
        />

        <div className="flex items-center gap-3 py-2">
          <input 
            type="checkbox" 
            id="isRecurring" 
            {...register('isRecurring')} 
            className="w-5 h-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          <label htmlFor="isRecurring" className="text-sm font-medium text-slate-700">
            {t('donations.recurring_monthly') || 'Make this a monthly donation'}
          </label>
        </div>

        <Button 
          type="submit" 
          size="lg"
          className="w-full text-base mt-2" 
        >
          {t('donations.submit') || 'Donate Now'}
        </Button>
      </div>
    </Form7States>
  );
}
