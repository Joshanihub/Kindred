'use client';

import React, { forwardRef } from 'react';
import { cn } from '@/lib/utils';
import { TranslatedText } from '@/components/translated-text'

interface FormInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  name: string;
  error?: string;
  helpText?: string;
}

export const FormInput = forwardRef<HTMLInputElement, FormInputProps>(
  ({ label, name, type = 'text', error, required, disabled, helpText, className, ...props }, ref) => {
    const id = `input-${name}`;

    return (
      <div className="flex flex-col gap-2">
        <label htmlFor={id} className="font-medium text-slate-700 text-sm">
          {label}
          {required && <span className="text-red-600 ml-1" aria-hidden="true"><TranslatedText messageKey="ui_text.text_df58248c414f" /></span>}
        </label>
        
        <input
          id={id}
          name={name}
          type={type}
          ref={ref}
          disabled={disabled}
          required={required}
          aria-required={required}
          aria-invalid={!!error}
          aria-describedby={
            error ? `${id}-error` : helpText ? `${id}-help` : undefined
          }
          className={cn(
            'px-3 py-2 border rounded-lg min-h-[48px] text-base transition-colors',
            'focus:outline-none focus:ring-2 focus:ring-blue-500',
            'disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed',
            error ? 'border-red-500 focus:ring-red-500' : 'border-slate-300',
            className
          )}
          {...props}
        />

        {error && (
          <p id={`${id}-error`} className="text-red-600 text-sm font-medium" role="alert">
            {error}
          </p>
        )}

        {helpText && !error && (
          <p id={`${id}-help`} className="text-slate-500 text-sm">
            {helpText}
          </p>
        )}
      </div>
    );
  }
);
FormInput.displayName = 'FormInput';
