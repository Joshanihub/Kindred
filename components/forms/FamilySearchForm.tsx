'use client';

import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Form7States } from './FormStates';
import { FormInput } from '../ui/FormInput';
import { Button } from '../ui/button';

const familySearchSchema = z.object({
  firstName: z.string().min(2, 'First name is required'),
  lastName: z.string().min(2, 'Last name is required'),
  lastKnownLocation: z.string().min(3, 'Last known location is required'),
  contactPhone: z.string().optional(),
  contactEmail: z.string().email('Invalid email address').optional().or(z.literal('')),
  relationship: z.string().min(2, 'Relationship is required'),
  notes: z.string().optional(),
});

type FamilySearchData = z.infer<typeof familySearchSchema>;

export function FamilySearchForm({ onSuccess }: { onSuccess?: () => void }) {
  const t = useTranslations();
  
  const { register, handleSubmit, formState: { errors } } = useForm<FamilySearchData>({
    resolver: zodResolver(familySearchSchema),
    mode: 'onBlur',
  });

  const onSubmit = async (data: FamilySearchData) => {
    const response = await fetch('/api/family-reunification', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, action: 'search' }),
    });

    if (!response.ok) {
      throw new Error(t('common.submit_failed') || 'Failed to submit search request.');
    }

    onSuccess?.();
  };

  return (
    <Form7States<FamilySearchData> onSubmit={onSubmit}>
      <div className="space-y-6 max-w-lg bg-white p-6 rounded-xl border shadow-sm">
        <h3 className="text-xl font-semibold mb-4 text-slate-800">
          {t('resources.family_safety') || 'Report Missing Person'}
        </h3>

        <div className="grid grid-cols-2 gap-4">
          <FormInput
            label={t('auth.first_name') || 'First Name'}
            {...register('firstName')}
            error={errors.firstName?.message}
            required
          />
          <FormInput
            label={t('auth.last_name') || 'Last Name'}
            {...register('lastName')}
            error={errors.lastName?.message}
            required
          />
        </div>

        <FormInput
          label={t('maps.location_name') || 'Last Known Location'}
          {...register('lastKnownLocation')}
          error={errors.lastKnownLocation?.message}
          required
        />

        <FormInput
          label="Your Relationship to Missing Person"
          {...register('relationship')}
          error={errors.relationship?.message}
          required
          placeholder="e.g. Sister, Friend"
        />

        <div className="grid grid-cols-2 gap-4">
          <FormInput
            label={t('auth.phone') || 'Your Phone Number'}
            type="tel"
            {...register('contactPhone')}
            error={errors.contactPhone?.message}
          />
          <FormInput
            label={t('auth.email') || 'Your Email'}
            type="email"
            {...register('contactEmail')}
            error={errors.contactEmail?.message}
          />
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="notes" className="font-medium text-slate-700 text-sm">
            {t('common.description') || 'Additional Details / Identifying Features'}
          </label>
          <textarea
            id="notes"
            {...register('notes')}
            className="px-3 py-2 border border-slate-300 rounded-lg min-h-[100px] focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <Button type="submit" size="lg" className="w-full text-base mt-2">
          {t('common.submit') || 'Submit Search Request'}
        </Button>
      </div>
    </Form7States>
  );
}
