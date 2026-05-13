// Comprehensive error handling utilities

export class AppError extends Error {
  constructor(
    public code: string,
    public message: string,
    public statusCode: number = 500,
    public details?: any
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const AppErrorCode = {
  // Auth errors
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  SESSION_EXPIRED: 'SESSION_EXPIRED',

  // Validation errors
  INVALID_INPUT: 'INVALID_INPUT',
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  MISSING_REQUIRED_FIELD: 'MISSING_REQUIRED_FIELD',

  // Resource errors
  NOT_FOUND: 'NOT_FOUND',
  DUPLICATE_ENTRY: 'DUPLICATE_ENTRY',
  CONFLICT: 'CONFLICT',

  // Network errors
  NETWORK_ERROR: 'NETWORK_ERROR',
  TIMEOUT: 'TIMEOUT',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',

  // Server errors
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  DATABASE_ERROR: 'DATABASE_ERROR',
  EXTERNAL_SERVICE_ERROR: 'EXTERNAL_SERVICE_ERROR',
};

export function isAppError(error: any): error is AppError {
  return error instanceof AppError;
}

export function handleError(error: any): AppError {
  if (isAppError(error)) {
    return error;
  }

  if (error instanceof TypeError) {
    return new AppError(
      AppErrorCode.INVALID_INPUT,
      'Invalid input provided',
      400,
      { originalError: error.message }
    );
  }

  if (error instanceof RangeError) {
    return new AppError(
      AppErrorCode.VALIDATION_FAILED,
      'Value out of acceptable range',
      400,
      { originalError: error.message }
    );
  }

  if (error?.response?.status) {
    const status = error.response.status;
    let code = AppErrorCode.INTERNAL_ERROR;

    if (status === 400) code = AppErrorCode.INVALID_INPUT;
    else if (status === 401) code = AppErrorCode.UNAUTHORIZED;
    else if (status === 403) code = AppErrorCode.FORBIDDEN;
    else if (status === 404) code = AppErrorCode.NOT_FOUND;
    else if (status === 409) code = AppErrorCode.CONFLICT;
    else if (status === 503) code = AppErrorCode.SERVICE_UNAVAILABLE;

    return new AppError(code, error.response.data?.message || error.message, status);
  }

  if (error?.message?.includes('Network')) {
    return new AppError(
      AppErrorCode.NETWORK_ERROR,
      'Network connection failed. Please check your internet connection.',
      0,
      { originalError: error.message }
    );
  }

  return new AppError(
    AppErrorCode.INTERNAL_ERROR,
    'An unexpected error occurred. Please try again later.',
    500,
    { originalError: error?.message || 'Unknown error' }
  );
}

export function getErrorMessage(error: any): string {
  if (isAppError(error)) {
    return error.message;
  }

  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === 'string') {
    return error;
  }

  return 'An unexpected error occurred. Please try again.';
}

// Retry mechanism for failed operations
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  initialDelay: number = 1000
): Promise<T> {
  let lastError: any;

  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (i < maxRetries - 1) {
        const delay = initialDelay * Math.pow(2, i);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }

  throw lastError;
}

// Safe async function wrapper
export async function safeAsync<T>(
  fn: () => Promise<T>,
  onError?: (error: AppError) => void
): Promise<[T | null, AppError | null]> {
  try {
    const result = await fn();
    return [result, null];
  } catch (error) {
    const appError = handleError(error);
    onError?.(appError);
    return [null, appError];
  }
}

// API error response handler
export function createApiErrorResponse(error: any, statusCode: number = 500) {
  const appError = handleError(error);
  return {
    status: statusCode,
    body: {
      error: {
        code: appError.code,
        message: appError.message,
        details: appError.details,
      },
    },
  };
}
