'use client';

import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Form7States } from './FormStates';
import { FormInput } from '../ui/FormInput';
import { Button } from '../ui/button';
import { TranslatedText } from '@/components/translated-text'

const profileSchema = z.object({
  displayName: z.string().min(2, 'Display name must be at least 2 characters').max(50),
  bio: z.string().max(500).optional(),
  location: z.string().max(100).optional(),
  language: z.string().optional(),
});

type ProfileData = z.infer<typeof profileSchema>;

export function ProfileForm({ initialData, onSuccess }: { initialData?: Partial<ProfileData>, onSuccess?: () => void }) {
  const t = useTranslations();
  
  const { register, formState: { errors } } = useForm<ProfileData>({
    resolver: zodResolver(profileSchema),
    mode: 'onBlur',
    defaultValues: initialData,
  });

  const onSubmit = async (data: ProfileData) => {
    // There is no /api/profile yet, so we use a mock or standard supabase endpoint if available
    // As per plan, we are supposed to create /api/profile later. 
    // We'll point this to /api/profile
    const response = await fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      throw new Error(t('common.submit_failed') || 'Failed to update profile.');
    }

    onSuccess?.();
  };

  return (
    <Form7States<ProfileData> onSubmit={onSubmit}>
      <div className="space-y-6 max-w-lg bg-white p-6 rounded-xl border shadow-sm">
        <h3 className="text-xl font-semibold mb-4 text-slate-800">
          {t('common.profile') || 'Profile Settings'}
        </h3>

        <FormInput
          label={t('auth.full_name_label') || 'Display Name'}
          {...register('displayName')}
          error={errors.displayName?.message}
          required
        />

        <FormInput
          label={t('common.location') || 'Location'}
          {...register('location')}
          error={errors.location?.message}
        />

        <div className="flex flex-col gap-2">
          <label htmlFor="language" className="font-medium text-slate-700 text-sm">
            {t('common.language') || 'Preferred Language'}
          </label>
          <select
            id="language"
            {...register('language')}
            className="px-3 py-2 border rounded-lg min-h-[48px] border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="en"><TranslatedText messageKey="common.language_en" /></option>
            <option value="es"><TranslatedText messageKey="common.language_es" /></option>
            <option value="fr"><TranslatedText messageKey="common.language_fr" /></option>
            <option value="ar"><TranslatedText messageKey="common.language_ar" /></option>
          </select>
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="bio" className="font-medium text-slate-700 text-sm"><TranslatedText messageKey="ui_text.text_b31fc969b488" /></label>
          <textarea
            id="bio"
            {...register('bio')}
            className="px-3 py-2 border border-slate-300 rounded-lg min-h-[100px] focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Tell us about yourself..."
          />
        </div>

        <Button type="submit" size="lg" className="w-full text-base mt-2">
          {t('common.save') || 'Save Profile'}
        </Button>
      </div>
    </Form7States>
  );
}
