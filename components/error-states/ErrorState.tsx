import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { TranslatedText } from '@/components/translated-text'

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  contactSupport?: boolean;
}

export function ErrorState({ title = 'An error occurred', message, onRetry, contactSupport }: ErrorStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-6 bg-red-50/50 border border-red-100 rounded-xl max-w-lg mx-auto text-center">
      <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-6">
        <AlertTriangle className="w-8 h-8 text-red-600" aria-hidden="true" />
      </div>
      <h3 className="text-lg font-semibold text-slate-900 mb-2">{title}</h3>
      <p className="text-slate-600 mb-8">{message}</p>
      <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
        {onRetry && (
          <button
            onClick={onRetry}
            className="px-6 py-2.5 bg-slate-900 text-white font-medium rounded-lg hover:bg-slate-800 transition-colors focus:ring-4 focus:ring-slate-200"
          ><TranslatedText messageKey="errors.try_again" /></button>
        )}
        {contactSupport && (
          <button className="px-6 py-2.5 bg-white border border-slate-200 text-slate-700 font-medium rounded-lg hover:bg-slate-50 transition-colors focus:ring-4 focus:ring-slate-100"><TranslatedText messageKey="ui_text.text_fe1a2922069b" /></button>
        )}
      </div>
    </div>
  );
}
