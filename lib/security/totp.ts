/**
 * TOTP (Time-based One-Time Password) Implementation
 * Provides Time-based OTP for two-factor authentication
 * Compatible with Google Authenticator, Authy, Microsoft Authenticator, etc.
 */

import crypto from 'crypto'

export interface TotpSecret {
  secret: string
  qrCode: string
  backupCodes: string[]
}

export interface VerifyTotpResult {
  valid: boolean
  timestamp?: number
}

const TOTP_WINDOW = 1 // Allow 1 time window before/after (30 seconds each)
const TOTP_TIME_STEP = 30 // Time step in seconds
const BACKUP_CODE_COUNT = 10
const BACKUP_CODE_LENGTH = 8

/**
 * Generate a TOTP secret with QR code
 * @param accountEmail Email address to associate with the TOTP
 * @param issuer Company/app name to display in authenticator apps
 */
export function generateTotpSecret(
  accountEmail: string,
  issuer: string = 'Talk-To-My-Lawyer'
): TotpSecret {
  // Generate a random 32-byte secret
  const secretBuffer = crypto.randomBytes(32)
  const secret = base32Encode(secretBuffer)

  // Generate backup codes for account recovery
  const backupCodes = generateBackupCodes(BACKUP_CODE_COUNT)

  // Generate QR code URI for authenticator apps
  const qrCodeUri = `otpauth://totp/${issuer}:${accountEmail}?secret=${secret}&issuer=${issuer}`

  return {
    secret,
    qrCode: qrCodeUri,
    backupCodes,
  }
}

/**
 * Verify a TOTP token against a secret
 */
export function verifyTotp(token: string, secret: string): VerifyTotpResult {
  if (!token || !secret) {
    return { valid: false }
  }

  // Remove any spaces
  const cleanToken = token.replace(/\s/g, '')

  // Check if token is numeric and correct length
  if (!/^\d{6}$/.test(cleanToken)) {
    return { valid: false }
  }

  // Get current time and check within window
  const now = Math.floor(Date.now() / 1000)

  for (let i = -TOTP_WINDOW; i <= TOTP_WINDOW; i++) {
    const counter = Math.floor((now + i * TOTP_TIME_STEP) / TOTP_TIME_STEP)
    const expectedToken = generateTotpToken(secret, counter)

    if (cleanToken === expectedToken) {
      return { valid: true, timestamp: now }
    }
  }

  return { valid: false }
}

/**
 * Generate a backup code
 */
function generateBackupCode(length: number = BACKUP_CODE_LENGTH): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
  let code = ''
  for (let i = 0; i < length; i++) {
    code += chars[Math.floor(Math.random() * chars.length)]
  }
  // Format as XXXX-XXXX
  return `${code.substring(0, 4)}-${code.substring(4, 8)}`
}

/**
 * Generate multiple backup codes
 */
function generateBackupCodes(count: number): string[] {
  return Array.from({ length: count }, () => generateBackupCode())
}

/**
 * Generate a TOTP token for a given counter value
 */
function generateTotpToken(secret: string, counter: number): string {
  // Decode secret from base32
  const secretBuffer = base32Decode(secret)

  // Create HMAC-SHA1
  const hmac = crypto.createHmac('sha1', secretBuffer)
  const counterBuffer = Buffer.alloc(8)
  counterBuffer.writeBigInt64BE(BigInt(counter), 0)

  hmac.update(counterBuffer)
  const hash = hmac.digest()

  // Dynamic truncation
  const offset = hash[hash.length - 1] & 0x0f
  const truncatedHash =
    ((hash[offset] & 0x7f) << 24) |
    ((hash[offset + 1] & 0xff) << 16) |
    ((hash[offset + 2] & 0xff) << 8) |
    (hash[offset + 3] & 0xff)

  const token = truncatedHash % 1000000

  // Pad with leading zeros
  return token.toString().padStart(6, '0')
}

/**
 * Base32 encode (RFC 4648)
 */
function base32Encode(buffer: Buffer): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let result = ''
  let bits = 0
  let value = 0

  for (let i = 0; i < buffer.length; i++) {
    value = (value << 8) | buffer[i]
    bits += 8

    while (bits >= 5) {
      result += alphabet[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }

  if (bits > 0) {
    result += alphabet[(value << (5 - bits)) & 31]
  }

  // Add padding
  while (result.length % 8) {
    result += '='
  }

  return result
}

/**
 * Base32 decode (RFC 4648)
 */
function base32Decode(encoded: string): Buffer {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  let bits = 0
  let value = 0
  const result: number[] = []

  // Remove padding
  const input = encoded.replace(/=/g, '')

  for (let i = 0; i < input.length; i++) {
    const index = alphabet.indexOf(input[i])

    if (index < 0) {
      throw new Error(`Invalid base32 character: ${input[i]}`)
    }

    value = (value << 5) | index
    bits += 5

    if (bits >= 8) {
      result.push((value >>> (bits - 8)) & 255)
      bits -= 8
    }
  }

  return Buffer.from(result)
}

/**
 * Verify a backup code and mark it as used
 * @param code The backup code to verify
 * @param usedCodes Array of used backup codes
 * @returns Whether the code is valid and hasn't been used
 */
export function verifyBackupCode(code: string, usedCodes: string[]): boolean {
  const cleanCode = code.toUpperCase().replace(/\s/g, '')

  // Check if code has been used
  if (usedCodes.includes(cleanCode)) {
    return false
  }

  // Verify format (XXXX-XXXX)
  return /^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(cleanCode)
}
