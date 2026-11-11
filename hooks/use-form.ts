'use client';

import type * as React from 'react';
import { useState, useCallback, useRef } from 'react';
import { validateField, ValidationRule } from '@/lib/form-validation';
import { offlineStorage } from '@/lib/offline-storage';

interface UseFormOptions<TValues extends Record<string, unknown>> {
  initialValues: TValues;
  validationSchema?: Record<string, ValidationRule | ValidationRule[]>;
  onSubmit: (values: TValues) => Promise<void>;
  offline?: boolean;
}

export function useForm<TValues extends Record<string, unknown>>({
  initialValues,
  validationSchema = {},
  onSubmit,
  offline = false,
}: UseFormOptions<TValues>) {
  const [values, setValues] = useState<TValues>(initialValues);
  const [errors, setErrors] = useState<Record<string, string | string[]>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const pendingDataRef = useRef<string | null>(null);

  const handleChange = useCallback((
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value, type } = e.target;
    const finalValue = type === 'checkbox' ? (e.target as HTMLInputElement).checked : value;

    setValues(prev => ({
      ...prev,
      [name]: finalValue,
    }));

    // Validate on change
    if (touched[name] && validationSchema[name]) {
      const error = validateField(name, finalValue, validationSchema[name]);
      setErrors(prev => ({
        ...prev,
        [name]: error || '',
      }));
    }
  }, [validationSchema, touched]);

  const handleBlur = useCallback((
    e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name } = e.target;
    setTouched(prev => ({
      ...prev,
      [name]: true,
    }));

    // Validate on blur
    if (validationSchema[name]) {
      const error = validateField(name, values[name], validationSchema[name]);
      setErrors(prev => ({
        ...prev,
        [name]: error || '',
      }));
    }
  }, [validationSchema, values]);

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitError(null);
    setIsSuccess(false);

    try {
      // Validate all fields
      const newErrors: Record<string, string | string[]> = {};
      Object.keys(validationSchema).forEach(fieldName => {
        const error = validateField(fieldName, values[fieldName], validationSchema[fieldName]);
        if (error) {
          newErrors[fieldName] = error;
        }
      });

      if (Object.keys(newErrors).length > 0) {
        setErrors(newErrors);
        setIsSubmitting(false);
        return;
      }

      // Handle offline submission
      if (offline && !navigator.onLine) {
        const dataId = await offlineStorage.saveData('cachedData', values);
        pendingDataRef.current = dataId;
        setIsSuccess(true);
        setValues(initialValues);
        return;
      }

      // Submit form
      await onSubmit(values);
      setIsSuccess(true);
      setValues(initialValues);
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : 'An error occurred while submitting the form'
      );

      // Fallback to offline storage if online submission fails
      if (offline) {
        try {
          const dataId = await offlineStorage.saveData('cachedData', values);
          pendingDataRef.current = dataId;
          setIsSuccess(true);
        } catch {
          // Continue with error state
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  }, [values, validationSchema, onSubmit, initialValues, offline]);

  const resetForm = useCallback(() => {
    setValues(initialValues);
    setErrors({});
    setTouched({});
    setSubmitError(null);
    setIsSuccess(false);
  }, [initialValues]);

  const setFieldValue = useCallback(<K extends keyof TValues>(name: K, value: TValues[K]) => {
    setValues(prev => ({
      ...prev,
      [name]: value,
    }));
  }, []);

  const setFieldError = useCallback((name: string, error: string) => {
    setErrors(prev => ({
      ...prev,
      [name]: error,
    }));
  }, []);

  return {
    values,
    errors,
    touched,
    isSubmitting,
    isSuccess,
    submitError,
    handleChange,
    handleBlur,
    handleSubmit,
    setFieldValue,
    setFieldError,
    resetForm,
  };
}
