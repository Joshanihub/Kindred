'use client';

import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Form7States } from './FormStates';
import { FormInput } from '../ui/FormInput';
import { Button } from '../ui/button';

const skillClassSchema = z.object({
  title: z.string().min(5, 'Title must be at least 5 characters').max(100),
  category: z.string().min(2, 'Category is required'),
  description: z.string().min(10, 'Description must be at least 10 characters'),
  format: z.enum(['in_person', 'online', 'hybrid']),
  location: z.string().optional(),
  maxParticipants: z.coerce.number().min(1).max(500),
});

type SkillClassData = z.infer<typeof skillClassSchema>;

export function SkillClassForm({ onSuccess }: { onSuccess?: () => void }) {
  const t = useTranslations();
  
  const { register, handleSubmit, formState: { errors }, watch } = useForm<SkillClassData>({
    resolver: zodResolver(skillClassSchema),
    mode: 'onBlur',
    defaultValues: {
      format: 'online',
      maxParticipants: 20,
    }
  });

  const format = watch('format');

  const onSubmit = async (data: SkillClassData) => {
    const response = await fetch('/api/skills', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, action: 'create_class' }),
    });

    if (!response.ok) {
      throw new Error(t('common.submit_failed') || 'Failed to create skill class.');
    }

    onSuccess?.();
  };

  return (
    <Form7States<SkillClassData> onSubmit={onSubmit}>
      <div className="space-y-6 max-w-lg bg-white p-6 rounded-xl border shadow-sm">
        <h3 className="text-xl font-semibold mb-4 text-slate-800">
          {t('resources.skills_training') || 'Host a Skill Class'}
        </h3>

        <FormInput
          label={t('common.title') || 'Class Title'}
          {...register('title')}
          error={errors.title?.message}
          required
        />

        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-2">
            <label htmlFor="category" className="font-medium text-slate-700 text-sm">
              Category <span className="text-red-600 ml-1" aria-hidden="true">*</span>
            </label>
            <select
              id="category"
              {...register('category')}
              className="px-3 py-2 border rounded-lg min-h-[48px] border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            >
              <option value="">Select category...</option>
              <option value="language">Language</option>
              <option value="tech">Technology</option>
              <option value="trade">Trade Skills</option>
              <option value="medical">First Aid / Medical</option>
              <option value="other">Other</option>
            </select>
            {errors.category && <p className="text-red-600 text-sm font-medium">{errors.category.message}</p>}
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="format" className="font-medium text-slate-700 text-sm">
              Format <span className="text-red-600 ml-1" aria-hidden="true">*</span>
            </label>
            <select
              id="format"
              {...register('format')}
              className="px-3 py-2 border rounded-lg min-h-[48px] border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="online">Online</option>
              <option value="in_person">In Person</option>
              <option value="hybrid">Hybrid</option>
            </select>
          </div>
        </div>

        {format !== 'online' && (
          <FormInput
            label={t('common.location') || 'Location'}
            {...register('location')}
            error={errors.location?.message}
            required={format === 'in_person'}
          />
        )}

        <FormInput
          label="Max Participants"
          type="number"
          min="1"
          {...register('maxParticipants')}
          error={errors.maxParticipants?.message}
          required
        />

        <div className="flex flex-col gap-2">
          <label htmlFor="description" className="font-medium text-slate-700 text-sm">
            {t('common.description') || 'Description'} <span className="text-red-600 ml-1" aria-hidden="true">*</span>
          </label>
          <textarea
            id="description"
            {...register('description')}
            className="px-3 py-2 border border-slate-300 rounded-lg min-h-[100px] focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />
          {errors.description && <p className="text-red-600 text-sm font-medium">{errors.description.message}</p>}
        </div>

        <Button type="submit" size="lg" className="w-full text-base mt-2">
          {t('common.submit') || 'Create Class'}
        </Button>
      </div>
    </Form7States>
  );
}
