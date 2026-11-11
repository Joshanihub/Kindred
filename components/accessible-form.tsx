'use client';

import React, { ReactNode, FormEvent } from 'react';
import { generateId } from '@/lib/accessibility';
import { TranslatedText } from '@/components/translated-text'

interface AccessibleFormProps {
  children: ReactNode;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  title: string;
  description?: string;
  className?: string;
}

export function AccessibleForm({
  children,
  onSubmit,
  title,
  description,
  className = '',
}: AccessibleFormProps) {
  const formId = generateId('form');
  const descId = description ? generateId('form-desc') : undefined;

  return (
    <form
      id={formId}
      onSubmit={onSubmit}
      className={`space-y-6 ${className}`}
      aria-describedby={descId}
    >
      <div className="space-y-2">
        <h2 className="text-2xl font-bold text-foreground">{title}</h2>
        {description && (
          <p id={descId} className="text-muted-foreground text-sm">
            {description}
          </p>
        )}
      </div>
      {children}
    </form>
  );
}

interface AccessibleInputProps {
  label: string;
  type?: string;
  placeholder?: string;
  required?: boolean;
  error?: string;
  helperText?: string;
  value?: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  disabled?: boolean;
  autoComplete?: string;
  pattern?: string;
  minLength?: number;
  maxLength?: number;
  className?: string;
}

export function AccessibleInput({
  label,
  type = 'text',
  placeholder,
  required = false,
  error,
  helperText,
  value,
  onChange,
  disabled = false,
  autoComplete,
  pattern,
  minLength,
  maxLength,
  className = '',
}: AccessibleInputProps) {
  const inputId = generateId('input');
  const errorId = error ? generateId('error') : undefined;
  const helperId = helperText ? generateId('helper') : undefined;

  return (
    <div className="space-y-2">
      <label
        htmlFor={inputId}
        className="block text-sm font-medium text-foreground"
      >
        {label}
        {required && <span className="ml-1 text-destructive"><TranslatedText messageKey="ui_text.text_df58248c414f" /></span>}
      </label>
      <input
        id={inputId}
        type={type}
        placeholder={placeholder}
        required={required}
        value={value}
        onChange={onChange}
        disabled={disabled}
        autoComplete={autoComplete}
        pattern={pattern}
        minLength={minLength}
        maxLength={maxLength}
        aria-describedby={`${errorId || ''} ${helperId || ''}`.trim()}
        aria-invalid={!!error}
        className={`w-full px-3 py-2 border border-input rounded-md bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50 ${
          error ? 'border-destructive focus:ring-destructive' : ''
        } ${className}`}
      />
      {helperText && (
        <p id={helperId} className="text-xs text-muted-foreground">
          {helperText}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

interface AccessibleSelectProps {
  label: string;
  options: Array<{ value: string; label: string }>;
  required?: boolean;
  error?: string;
  value?: string;
  onChange?: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  disabled?: boolean;
  className?: string;
}

export function AccessibleSelect({
  label,
  options,
  required = false,
  error,
  value,
  onChange,
  disabled = false,
  className = '',
}: AccessibleSelectProps) {
  const selectId = generateId('select');
  const errorId = error ? generateId('error') : undefined;

  return (
    <div className="space-y-2">
      <label
        htmlFor={selectId}
        className="block text-sm font-medium text-foreground"
      >
        {label}
        {required && <span className="ml-1 text-destructive"><TranslatedText messageKey="ui_text.text_df58248c414f" /></span>}
      </label>
      <select
        id={selectId}
        required={required}
        value={value}
        onChange={onChange}
        disabled={disabled}
        aria-describedby={errorId}
        aria-invalid={!!error}
        className={`w-full px-3 py-2 border border-input rounded-md bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50 ${
          error ? 'border-destructive focus:ring-destructive' : ''
        } ${className}`}
      >
        <option value=""><TranslatedText messageKey="ui_text.text_08d7aa35da9a" /></option>
        {options.map(option => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error && (
        <p id={errorId} className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
