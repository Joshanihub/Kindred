'use client';

import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Form7States } from './FormStates';
import { FormInput } from '../ui/FormInput';
import { Button } from '../ui/button';
import { TranslatedText } from '@/components/translated-text'

const supplySchema = z.object({
  title: z.string().min(5, 'Title must be at least 5 characters'),
  category: z.enum(['medical', 'food', 'shelter', 'clothing', 'other']),
  quantity: z.coerce.number().min(1, 'Quantity must be at least 1'),
  location: z.string().min(3, 'Location is required'),
  description: z.string().optional(),
});

type SupplyData = z.infer<typeof supplySchema>;

export function SupplyForm({ onSuccess }: { onSuccess?: () => void }) {
  const t = useTranslations();
  
  const { register, formState: { errors } } = useForm<SupplyData>({
    resolver: zodResolver(supplySchema),
    mode: 'onBlur',
  });

  const onSubmit = async (data: SupplyData) => {
    const response = await fetch('/api/supply-chain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      throw new Error(t('common.submit_failed') || 'Failed to submit supply listing.');
    }

    onSuccess?.();
  };

  return (
    <Form7States<SupplyData> onSubmit={onSubmit}>
      <div className="space-y-6 max-w-lg bg-white p-6 rounded-xl border shadow-sm">
        <h3 className="text-xl font-semibold mb-4 text-slate-800">{t('resources.supplies') || 'List Supplies'}</h3>

        <FormInput
          label={t('common.title') || 'Item Title'}
          {...register('title')}
          error={errors.title?.message}
          placeholder="e.g. 50 First Aid Kits"
          required
        />

        <div className="flex flex-col gap-2">
          <label htmlFor="category" className="font-medium text-slate-700 text-sm"><TranslatedText messageKey="ui_text.text_48f5cb782eaf" /><span className="text-red-600 ml-1" aria-hidden="true"><TranslatedText messageKey="ui_text.text_df58248c414f" /></span>
          </label>
          <select
            id="category"
            {...register('category')}
            className="px-3 py-2 border rounded-lg min-h-[48px] border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
            aria-invalid={!!errors.category}
          >
            <option value="medical"><TranslatedText messageKey="campaigns.type_medical" /></option>
            <option value="food"><TranslatedText messageKey="campaigns.type_food" /></option>
            <option value="shelter"><TranslatedText messageKey="campaigns.type_shelter" /></option>
            <option value="clothing"><TranslatedText messageKey="ui_text.text_d31d367bc5c7" /></option>
            <option value="other"><TranslatedText messageKey="contact.sub_other" /></option>
          </select>
          {errors.category && <p className="text-red-600 text-sm font-medium">{errors.category.message}</p>}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <FormInput
            label="Quantity"
            type="number"
            min="1"
            {...register('quantity')}
            error={errors.quantity?.message}
            required
          />
          <FormInput
            label={t('common.location') || 'Location'}
            {...register('location')}
            error={errors.location?.message}
            required
          />
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="description" className="font-medium text-slate-700 text-sm">
            {t('common.description') || 'Description'}
          </label>
          <textarea
            id="description"
            {...register('description')}
            className="px-3 py-2 border border-slate-300 rounded-lg min-h-[100px] focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Additional details about the supplies..."
          />
        </div>

        <Button type="submit" size="lg" className="w-full text-base mt-2">
          {t('common.submit') || 'Submit Listing'}
        </Button>
      </div>
    </Form7States>
  );
}
