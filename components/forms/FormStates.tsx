'use client';

import React, { useState } from 'react';

export function useFormState<T extends Record<string, any>>(
  onSubmit: (data: T) => Promise<void>
) {
  const [state, setState] = useState<'idle' | 'touched' | 'validating' | 'submitting' | 'success' | 'error'>('idle');
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleChange = (field: keyof T, value: any) => {
    if (state === 'idle') setState('touched');
    setData(prev => prev ? { ...prev, [field]: value } : ({ [field]: value } as unknown as T));
  };

  const handleValidate = async () => {
    setState('validating');
    // Client-side validation delay simulation
    await new Promise(r => setTimeout(r, 100));
    setState('touched');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;

    setState('submitting');
    try {
      await onSubmit(data);
      setState('success');
      setTimeout(() => {
        setState('idle');
        setData(null);
      }, 2000);
    } catch (err) {
      setState('error');
      setError((err as Error).message);
    }
  };

  return { state, data, error, handleChange, handleValidate, handleSubmit, setData, setError, setState };
}

export function Form7States<T extends Record<string, any>>({
  onSubmit,
  children,
}: {
  onSubmit: (data: T) => Promise<void>;
  children?: React.ReactNode;
}) {
  const { state, error, handleSubmit } = useFormState(onSubmit);

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {state === 'idle' && <p className="text-slate-500 sr-only">Ready to submit</p>}
      {state === 'validating' && <p className="text-yellow-600 text-sm">Validating...</p>}
      {state === 'submitting' && <p className="text-blue-600 text-sm">Submitting...</p>}
      {state === 'success' && <p className="text-green-600 text-sm font-medium">✓ Success!</p>}
      {state === 'error' && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm" role="alert">
          {error || 'Something went wrong'}
        </div>
      )}

      {children}
    </form>
  );
}
