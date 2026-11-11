'use client';

import { useEffect, useRef } from 'react';
import type { ElementType, ReactNode } from 'react';
import { TranslatedText } from '@/components/translated-text'

interface ScreenReaderAnnouncerProps {
  message: string;
  priority?: 'polite' | 'assertive';
  onAnnounce?: () => void;
}

export function ScreenReaderAnnouncer({
  message,
  priority = 'polite',
  onAnnounce,
}: ScreenReaderAnnouncerProps) {
  const previousMessageRef = useRef('');

  useEffect(() => {
    if (message && message !== previousMessageRef.current) {
      previousMessageRef.current = message;
      onAnnounce?.();
    }
  }, [message, onAnnounce]);

  return (
    <div
      role="status"
      aria-live={priority}
      aria-atomic="true"
      className="sr-only"
    >
      {message}
    </div>
  );
}

// Skip to main content button
export function SkipToMain() {
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:top-0 focus:left-0 focus:z-50 focus:p-4 focus:bg-primary focus:text-primary-foreground focus:rounded-md"
    ><TranslatedText messageKey="ui_text.text_be504f616fd1" /></a>
  );
}

// Accessible heading with proper hierarchy
interface AccessibleHeadingProps {
  level: 1 | 2 | 3 | 4 | 5 | 6;
  children: ReactNode;
  className?: string;
}

export function AccessibleHeading({
  level,
  children,
  className = '',
}: AccessibleHeadingProps) {
  const Heading = `h${level}` as ElementType;
  
  return (
    <Heading className={`font-bold ${className}`}>
      {children}
    </Heading>
  );
}
