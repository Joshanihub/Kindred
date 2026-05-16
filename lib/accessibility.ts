// WCAG 2.1 AA Accessibility Utilities

// Announce to screen readers
export const announceToScreenReader = (message: string, priority: 'polite' | 'assertive' = 'polite') => {
  const announcement = document.createElement('div');
  announcement.setAttribute('role', 'status');
  announcement.setAttribute('aria-live', priority);
  announcement.setAttribute('aria-atomic', 'true');
  announcement.className = 'sr-only';
  announcement.textContent = message;
  document.body.appendChild(announcement);
  
  setTimeout(() => announcement.remove(), 1000);
};

// Generate unique IDs for aria-labelledby
export const generateId = (prefix: string): string => {
  return `${prefix}-${Math.random().toString(36).substr(2, 9)}`;
};

// Check if element is visible
export const isElementVisible = (element: HTMLElement): boolean => {
  return !!(element.offsetWidth || element.offsetHeight || element.getClientRects().length);
};

// Get focused element
export const getFocusableElements = (container: HTMLElement): HTMLElement[] => {
  const selector = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
  ].join(',');
  
  return Array.from(container.querySelectorAll(selector));
};

// Skip to main content
export const focusMainContent = () => {
  const main = document.querySelector('main');
  if (main) {
    (main as HTMLElement).focus();
    (main as HTMLElement).scrollIntoView({ behavior: 'smooth' });
  }
};

// Color contrast checker
export const getContrastRatio = (foreground: string, background: string): number => {
  const getLuminance = (color: string) => {
    const rgb = color.match(/\d+/g)?.map(Number) || [0, 0, 0];
    const [r, g, b] = rgb.map(val => {
      val = val / 255;
      return val <= 0.03928 ? val / 12.92 : Math.pow((val + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  
  const l1 = getLuminance(foreground);
  const l2 = getLuminance(background);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  
  return (lighter + 0.05) / (darker + 0.05);
};

// Validate WCAG compliance
export const validateWCAGCompliance = (element: HTMLElement): string[] => {
  const issues: string[] = [];
  
  // Check for alt text on images
  element.querySelectorAll('img').forEach(img => {
    if (!img.alt && !img.getAttribute('aria-label')) {
      issues.push(`Image missing alt text: ${img.src}`);
    }
  });
  
  // Check for form labels
  element.querySelectorAll('input, textarea, select').forEach(input => {
    const formControl = input as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
    const id = input.id;
    const label = id ? document.querySelector(`label[for="${id}"]`) : null;
    if (!label && !input.getAttribute('aria-label')) {
      issues.push(`Form control missing label: ${formControl.name || 'unnamed'}`);
    }
  });
  
  // Check for keyboard navigation
  const focusable = getFocusableElements(element);
  if (focusable.length === 0) {
    issues.push('No keyboard navigable elements found');
  }
  
  return issues;
};
