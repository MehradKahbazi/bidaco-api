/**
 * Authentication methods supported by the application.
 *
 * These values are intentionally independent from `AuthProvider` because
 * OTP authentication does not represent a persistent external account.
 *
 * @enum AuthMethod
 */
export enum AuthMethod {
  PASSWORD = 'PASSWORD',
  OTP = 'OTP',
  GOOGLE = 'GOOGLE',
}
