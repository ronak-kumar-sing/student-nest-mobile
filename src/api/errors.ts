/**
 * API error handling.
 *
 * All backend errors follow the envelope:
 * ```json
 * {
 *   "error": {
 *     "code": "ERROR_CODE",
 *     "message": "Human-readable message (don't switch on this)",
 *     "details": [{ "field": "...", "issue": "..." }]
 *   },
 *   "requestId": "uuid"
 * }
 * ```
 *
 * **Rule:** Always switch on `error.code`, never on `message`.
 */

import { formatDateOnly } from '@/lib/dates';

// ─── Error Codes ────────────────────────────────────────────────────

export const ErrorCodes = {
  // General
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  INVALID_TRANSITION: 'INVALID_TRANSITION',
  RATE_LIMITED: 'RATE_LIMITED',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',

  // Auth
  OTP_INVALID: 'OTP_INVALID',
  OTP_EXPIRED: 'OTP_EXPIRED',
  OTP_LOCKED: 'OTP_LOCKED',
  ALREADY_REGISTERED: 'ALREADY_REGISTERED',
  /** Signed in with Firebase but POST /v1/auth/signup not done yet (403). */
  PROFILE_REQUIRED: 'PROFILE_REQUIRED',
  PHONE_REQUIRED: 'PHONE_REQUIRED',
  KYC_REQUIRED: 'KYC_REQUIRED',

  // Account
  ACCOUNT_SUSPENDED: 'ACCOUNT_SUSPENDED',
  ACCOUNT_BANNED: 'ACCOUNT_BANNED',

  // Property & Search
  PROPERTY_UNAVAILABLE: 'PROPERTY_UNAVAILABLE',
  FAVORITES_LIMIT: 'FAVORITES_LIMIT',
  SEARCH_UNAVAILABLE: 'SEARCH_UNAVAILABLE',
  CURSOR_MISMATCH: 'CURSOR_MISMATCH',
  LOCATION_UNSUPPORTED: 'LOCATION_UNSUPPORTED',

  // Booking & Transact
  BOOKING_SLOT_TAKEN: 'BOOKING_SLOT_TAKEN',
  BOOKING_CONFLICT: 'BOOKING_CONFLICT',
  DUPLICATE_APPLICATION: 'DUPLICATE_APPLICATION',
  TOO_MANY_PENDING: 'TOO_MANY_PENDING',
  GENDER_POLICY_MISMATCH: 'GENDER_POLICY_MISMATCH',

  // Roommates & Users
  DUPLICATE_REQUEST: 'DUPLICATE_REQUEST',
  TARGET_INACTIVE: 'TARGET_INACTIVE',
  TOO_MANY_REQUESTS: 'TOO_MANY_REQUESTS',
  BLOCKED: 'BLOCKED',
  CANNOT_ACT_ON_SELF: 'CANNOT_ACT_ON_SELF',
  GENDER_REQUIRED: 'GENDER_REQUIRED',
  ACTIVE_BOOKINGS_EXIST: 'ACTIVE_BOOKINGS_EXIST',
  /** Shared demo accounts cannot become an owner or request deletion (403). */
  DEMO_ACCOUNT_LOCKED: 'DEMO_ACCOUNT_LOCKED',

  // Security
  APP_CHECK_FAILED: 'APP_CHECK_FAILED',

  // Server codes used by one feature each
  TOKEN_REVOKED: 'TOKEN_REVOKED',
  REAUTH_REQUIRED: 'REAUTH_REQUIRED',
  INVALID_STATE: 'INVALID_STATE',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
  UNSUPPORTED_MEDIA_TYPE: 'UNSUPPORTED_MEDIA_TYPE',
  IDEMPOTENCY_KEY_REUSED: 'IDEMPOTENCY_KEY_REUSED',
  IDEMPOTENCY_IN_PROGRESS: 'IDEMPOTENCY_IN_PROGRESS',
  INTERNAL: 'INTERNAL',
  PHONE_IN_USE: 'PHONE_IN_USE',
  PHONE_NOT_IN_TOKEN: 'PHONE_NOT_IN_TOKEN',
  UPLOAD_NOT_FOUND: 'UPLOAD_NOT_FOUND',
  OPEN_LISTINGS_EXIST: 'OPEN_LISTINGS_EXIST',
  KYC_ALREADY_APPROVED: 'KYC_ALREADY_APPROVED',
  KYC_IN_REVIEW: 'KYC_IN_REVIEW',
  KYC_FILES_MISSING: 'KYC_FILES_MISSING',
  LISTING_LIMIT: 'LISTING_LIMIT',
  LISTING_INCOMPLETE: 'LISTING_INCOMPLETE',
  CAPACITY_BELOW_OCCUPIED: 'CAPACITY_BELOW_OCCUPIED',
  IMAGE_LIMIT: 'IMAGE_LIMIT',
  COVER_REQUIRED: 'COVER_REQUIRED',
  CHECK_IN_TOO_EARLY: 'CHECK_IN_TOO_EARLY',
  DUPLICATE_TOUR: 'DUPLICATE_TOUR',
  TOO_MANY_TOURS: 'TOO_MANY_TOURS',
  SLOT_INVALID: 'SLOT_INVALID',
  MEETING_LINK_REQUIRED: 'MEETING_LINK_REQUIRED',
  THREAD_CLOSED: 'THREAD_CLOSED',
  LINK_NOT_ALLOWED: 'LINK_NOT_ALLOWED',
  PROFILE_INCOMPLETE: 'PROFILE_INCOMPLETE',
  REVIEW_NOT_ELIGIBLE: 'REVIEW_NOT_ELIGIBLE',
  ALREADY_REVIEWED: 'ALREADY_REVIEWED',
  ALREADY_REPLIED: 'ALREADY_REPLIED',
  EDIT_WINDOW_CLOSED: 'EDIT_WINDOW_CLOSED',
  DUPLICATE_REPORT: 'DUPLICATE_REPORT',
  CANNOT_REPORT_SELF: 'CANNOT_REPORT_SELF',
  REASON_REQUIRED: 'REASON_REQUIRED',

  // Client-side only
  NETWORK_ERROR: 'NETWORK_ERROR',
  TIMEOUT: 'TIMEOUT',
} as const;

export type ErrorCode = (typeof ErrorCodes)[keyof typeof ErrorCodes];

// ─── Error → i18n Key Map ───────────────────────────────────────────

const errorI18nMap: Record<string, string> = Object.fromEntries(
  Object.values(ErrorCodes).map((code) => [code, `errors.${code}`]),
);

/**
 * Get the i18n translation key for a given error code.
 * Falls back to generic error message ('errors.UNKNOWN') for unknown codes.
 */
export function getErrorMessage(code: string): string {
  return errorI18nMap[code] ?? 'errors.UNKNOWN';
}

/**
 * The translation key for an error, with any values the server sent in `details`.
 * Use it as `t(key, values)`.
 */
export function getErrorTranslation(error: unknown): {
  key: string;
  values?: Record<string, string>;
} {
  const code = getErrorCode(error);

  if (code === ErrorCodes.CHECK_IN_TOO_EARLY && isApiError(error)) {
    const opensOn = Array.isArray(error.details) ? undefined : error.details?.opensOn;
    if (typeof opensOn === 'string') {
      return { key: 'errors.CHECK_IN_OPENS_ON', values: { date: formatDateOnly(opensOn) } };
    }
  }

  return { key: getErrorMessage(code) };
}

// ─── Status Code Fallbacks ──────────────────────────────────────────

function getCodeForStatus(status: number): string {
  switch (status) {
    case 401:
      return ErrorCodes.UNAUTHENTICATED;
    case 403:
      return ErrorCodes.FORBIDDEN;
    case 404:
      return ErrorCodes.NOT_FOUND;
    case 429:
      return ErrorCodes.RATE_LIMITED;
    case 503:
      return ErrorCodes.SERVICE_UNAVAILABLE;
    default:
      return ErrorCodes.INTERNAL_ERROR;
  }
}

// ─── ApiError Class ─────────────────────────────────────────────────

export type ApiErrorDetails = Record<string, unknown> | Record<string, unknown>[] | null;

export class ApiError extends Error {
  /** Machine-readable error code — switch on this, never on `message` */
  readonly code: ErrorCode | string;

  /** Optional structured details (e.g. field-level validation errors array or record) */
  readonly details: ApiErrorDetails;

  /** Backend-generated request ID for support / debugging */
  readonly requestId: string | null;

  /** HTTP status code */
  readonly statusCode: number;

  /** Seconds to wait before retrying (from Retry-After header) */
  readonly retryAfterSec: number | null;

  constructor({
    code,
    message,
    details,
    requestId,
    statusCode,
    retryAfterSec,
  }: {
    code: string;
    message: string;
    details?: ApiErrorDetails;
    requestId?: string | null;
    statusCode: number;
    retryAfterSec?: number | null;
  }) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.details = details ?? null;
    this.requestId = requestId ?? null;
    this.statusCode = statusCode;
    this.retryAfterSec = retryAfterSec ?? null;
  }

  /** Whether the error is a client error (4xx) */
  get isClientError(): boolean {
    return this.statusCode >= 400 && this.statusCode < 500;
  }

  /** Whether the error is a server error (5xx) */
  get isServerError(): boolean {
    return this.statusCode >= 500;
  }

  /** Whether the user needs to re-authenticate */
  get requiresAuth(): boolean {
    return this.code === ErrorCodes.UNAUTHENTICATED;
  }
}

/**
 * Type guard to check if an unknown error is an ApiError.
 */
export function isApiError(e: unknown): e is ApiError {
  return e instanceof ApiError;
}

/**
 * Returns the ApiError code or 'UNKNOWN'.
 */
export function getErrorCode(error: unknown): string {
  if (isApiError(error)) {
    return error.code;
  }
  return 'UNKNOWN';
}

// ─── Factory ────────────────────────────────────────────────────────

interface ErrorResponseBody {
  error?: {
    code?: string;
    message?: string;
    details?: Record<string, unknown> | Record<string, unknown>[];
    requestId?: string;
  };
  requestId?: string;
}

/**
 * Create an `ApiError` from a fetch Response.
 *
 * Attempts to parse the standard error envelope from the response body.
 * Falls back to generic values and status-based codes if parsing fails.
 */
export async function createApiError(response: Response): Promise<ApiError> {
  let body: ErrorResponseBody | null = null;

  try {
    body = (await response.json()) as ErrorResponseBody;
  } catch {
    // Body wasn't valid JSON — fall through to defaults
  }

  const error = body?.error;

  let retryAfterSec: number | null = null;
  const retryHeader = response.headers.get('retry-after');
  if (retryHeader) {
    const parsed = parseInt(retryHeader, 10);
    if (!isNaN(parsed)) {
      retryAfterSec = parsed;
    }
  }

  const code = error?.code ?? getCodeForStatus(response.status);
  const message = error?.message ?? (response.statusText ? response.statusText : 'An unexpected error occurred');
  const details = error?.details ?? null;
  const requestId = body?.requestId ?? error?.requestId ?? response.headers.get('x-request-id') ?? null;

  return new ApiError({
    code,
    message,
    details,
    requestId,
    statusCode: response.status,
    retryAfterSec,
  });
}

/**
 * Create a network-level `ApiError` (no response from server).
 */
export function createNetworkError(error: unknown): ApiError {
  const message = error instanceof Error ? error.message : 'Network error';

  return new ApiError({
    code: ErrorCodes.NETWORK_ERROR,
    message,
    statusCode: 0,
  });
}
