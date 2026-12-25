import { ApiError, getErrorMessage, getErrorTranslation } from '@/api/errors';
import en from '@/i18n/en.json';

/** Every code in the backend's ErrorCode enum. */
const SERVER_CODES = [
  'VALIDATION_FAILED', 'UNAUTHENTICATED', 'TOKEN_REVOKED', 'REAUTH_REQUIRED', 'APP_CHECK_FAILED',
  'FORBIDDEN', 'ACCOUNT_SUSPENDED', 'DEMO_ACCOUNT_LOCKED', 'PROFILE_REQUIRED', 'KYC_REQUIRED',
  'PHONE_REQUIRED', 'NOT_FOUND', 'INVALID_TRANSITION', 'INVALID_STATE', 'RATE_LIMITED',
  'PAYLOAD_TOO_LARGE', 'UNSUPPORTED_MEDIA_TYPE', 'IDEMPOTENCY_KEY_REUSED',
  'IDEMPOTENCY_IN_PROGRESS', 'SERVICE_UNAVAILABLE', 'INTERNAL', 'ALREADY_REGISTERED',
  'PHONE_IN_USE', 'PHONE_NOT_IN_TOKEN', 'OTP_INVALID', 'OTP_EXPIRED', 'OTP_LOCKED',
  'GENDER_REQUIRED', 'UPLOAD_NOT_FOUND', 'ACTIVE_BOOKINGS_EXIST', 'OPEN_LISTINGS_EXIST',
  'KYC_ALREADY_APPROVED', 'KYC_IN_REVIEW', 'KYC_FILES_MISSING', 'LISTING_LIMIT',
  'LISTING_INCOMPLETE', 'CAPACITY_BELOW_OCCUPIED', 'IMAGE_LIMIT', 'COVER_REQUIRED',
  'SEARCH_UNAVAILABLE', 'CURSOR_MISMATCH', 'LOCATION_UNSUPPORTED', 'FAVORITES_LIMIT',
  'BOOKING_SLOT_TAKEN', 'DUPLICATE_APPLICATION', 'TOO_MANY_PENDING', 'PROPERTY_UNAVAILABLE',
  'GENDER_POLICY_MISMATCH', 'CHECK_IN_TOO_EARLY', 'DUPLICATE_TOUR', 'TOO_MANY_TOURS',
  'SLOT_INVALID', 'MEETING_LINK_REQUIRED', 'THREAD_CLOSED', 'LINK_NOT_ALLOWED', 'BLOCKED',
  'DUPLICATE_REQUEST', 'TARGET_INACTIVE', 'TOO_MANY_REQUESTS', 'PROFILE_INCOMPLETE',
  'REVIEW_NOT_ELIGIBLE', 'ALREADY_REVIEWED', 'ALREADY_REPLIED', 'EDIT_WINDOW_CLOSED',
  'DUPLICATE_REPORT', 'CANNOT_REPORT_SELF', 'CANNOT_ACT_ON_SELF', 'REASON_REQUIRED',
];

const messages = en.errors as Record<string, string>;

describe('error messages', () => {
  it.each(SERVER_CODES)('has its own message for %s', (code) => {
    expect(getErrorMessage(code)).toBe(`errors.${code}`);
    expect(messages[code]).toBeTruthy();
  });

  it('falls back to the generic message for an unknown code', () => {
    expect(getErrorMessage('SOMETHING_NEW')).toBe('errors.UNKNOWN');
  });

  it('adds the opening date the server sends with CHECK_IN_TOO_EARLY', () => {
    const error = new ApiError({
      code: 'CHECK_IN_TOO_EARLY',
      message: 'Check-in is not open yet',
      details: { opensOn: '2026-12-29' },
      statusCode: 409,
    });

    expect(getErrorTranslation(error)).toEqual({
      key: 'errors.CHECK_IN_OPENS_ON',
      values: { date: '29 Dec 2026' },
    });
  });

  it('keeps the plain message when no date is sent', () => {
    const error = new ApiError({ code: 'CHECK_IN_TOO_EARLY', message: 'x', statusCode: 409 });

    expect(getErrorTranslation(error)).toEqual({ key: 'errors.CHECK_IN_TOO_EARLY' });
  });
});
