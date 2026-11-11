// Comprehensive form validation for all ACCORD forms

export interface ValidationRule {
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  pattern?: RegExp;
  custom?: (value: unknown) => string | null;
  message?: string;
}

export interface ValidationSchema {
  [fieldName: string]: ValidationRule | ValidationRule[];
}

export interface ValidationErrors {
  [fieldName: string]: string | string[];
}

// Validators
export const validators = {
  email: (value: string): string | null => {
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return regex.test(value) ? null : 'Invalid email address';
  },

  phone: (value: string): string | null => {
    const regex = /^[+]?[(]?[0-9]{3}[)]?[-\s.]?[0-9]{3}[-\s.]?[0-9]{4,6}$/;
    return regex.test(value) ? null : 'Invalid phone number';
  },

  url: (value: string): string | null => {
    try {
      new URL(value);
      return null;
    } catch {
      return 'Invalid URL';
    }
  },

  password: (value: string): string | null => {
    if (value.length < 8) return 'Password must be at least 8 characters';
    if (!/[A-Z]/.test(value)) return 'Password must contain an uppercase letter';
    if (!/[a-z]/.test(value)) return 'Password must contain a lowercase letter';
    if (!/[0-9]/.test(value)) return 'Password must contain a number';
    return null;
  },

  strongPassword: (value: string): string | null => {
    const passwordError = validators.password(value);
    if (passwordError) return passwordError;
    const specialCharacters = "!@#$%^&*()_+-={}[];':\"\\|,.<>/?"
    if (![...value].some((character) => specialCharacters.includes(character))) {
      return 'Password must contain a special character';
    }
    return null;
  },

  zipCode: (value: string): string | null => {
    const regex = /^[0-9]{5}(?:-[0-9]{4})?$/;
    return regex.test(value) ? null : 'Invalid ZIP code';
  },

  creditCard: (value: string): string | null => {
    const regex = /^[0-9]{13,19}$/;
    if (!regex.test(value.replace(/\s/g, ''))) {
      return 'Invalid credit card number';
    }
    return null;
  },

  date: (value: string): string | null => {
    const date = new Date(value);
    return date instanceof Date && !isNaN(date.getTime()) ? null : 'Invalid date';
  },

  futureDate: (value: string): string | null => {
    const date = new Date(value);
    return date > new Date() ? null : 'Date must be in the future';
  },

  pastDate: (value: string): string | null => {
    const date = new Date(value);
    return date < new Date() ? null : 'Date must be in the past';
  },

  noSpaces: (value: string): string | null => {
    return /^\S+$/.test(value) ? null : 'Field cannot contain spaces';
  },

  alphanumeric: (value: string): string | null => {
    return /^[a-zA-Z0-9]+$/.test(value) ? null : 'Field must contain only letters and numbers';
  },

  onlyLetters: (value: string): string | null => {
    return /^[a-zA-Z\s]+$/.test(value) ? null : 'Field must contain only letters';
  },

  onlyNumbers: (value: string): string | null => {
    return /^[0-9]+$/.test(value) ? null : 'Field must contain only numbers';
  },
};

// Main validation function
export function validateForm(
  data: Record<string, unknown>,
  schema: ValidationSchema
): ValidationErrors {
  const errors: ValidationErrors = {};

  Object.keys(schema).forEach(fieldName => {
    const fieldRules = schema[fieldName];
    if (!fieldRules) return;

    const rules = Array.isArray(fieldRules) ? fieldRules : [fieldRules];
    const fieldErrors: string[] = [];
    const value = data[fieldName];

    rules.forEach(rule => {
      // Required validation
      if (rule.required && (!value || value.toString().trim() === '')) {
        fieldErrors.push(rule.message || `${fieldName} is required`);
        return;
      }

      if (!value) return; // Skip other validations if field is empty and not required

      // Min length
      if (rule.minLength && value.toString().length < rule.minLength) {
        fieldErrors.push(
          rule.message || `${fieldName} must be at least ${rule.minLength} characters`
        );
      }

      // Max length
      if (rule.maxLength && value.toString().length > rule.maxLength) {
        fieldErrors.push(
          rule.message || `${fieldName} must not exceed ${rule.maxLength} characters`
        );
      }

      // Pattern matching
      if (rule.pattern && !rule.pattern.test(value.toString())) {
        fieldErrors.push(rule.message || `${fieldName} format is invalid`);
      }

      // Custom validation
      if (rule.custom) {
        const customError = rule.custom(value);
        if (customError) {
          fieldErrors.push(customError);
        }
      }
    });

    if (fieldErrors.length > 0) {
      errors[fieldName] = fieldErrors.length === 1 ? fieldErrors[0] : fieldErrors;
    }
  });

  return errors;
}

// Validate single field
export function validateField(
  fieldName: string,
  value: unknown,
  rule: ValidationRule | ValidationRule[]
): string | null {
  const rules = Array.isArray(rule) ? rule : [rule];

  for (const r of rules) {
    // Required
    if (r.required && (!value || value.toString().trim() === '')) {
      return r.message || `${fieldName} is required`;
    }

    if (!value) continue;

    // Min length
    if (r.minLength && value.toString().length < r.minLength) {
      return r.message || `Must be at least ${r.minLength} characters`;
    }

    // Max length
    if (r.maxLength && value.toString().length > r.maxLength) {
      return r.message || `Must not exceed ${r.maxLength} characters`;
    }

    // Pattern
    if (r.pattern && !r.pattern.test(value.toString())) {
      return r.message || 'Invalid format';
    }

    // Custom
    if (r.custom) {
      const error = r.custom(value);
      if (error) return error;
    }
  }

  return null;
}
