/**
 * CAPTCHA Integration for Bot Protection
 * Uses reCAPTCHA v3 for invisible bot detection
 */

export interface VerifyCaptchaOptions {
  token: string
  expectedAction: string
  minScore?: number
}

export interface VerifyCaptchaResult {
  success: boolean
  score: number
  action: string
  challenge_ts?: string
  hostname?: string
  error_codes?: string[]
}

const RECAPTCHA_VERIFY_URL = 'https://www.google.com/recaptcha/api/siteverify'
const DEFAULT_MIN_SCORE = 0.5 // reCAPTCHA v3 score threshold (0.0 - 1.0)

/**
 * Verify a reCAPTCHA v3 token
 */
export async function verifyCaptcha(
  options: VerifyCaptchaOptions
): Promise<VerifyCaptchaResult> {
  const secretKey = process.env.RECAPTCHA_SECRET_KEY

  if (!secretKey) {
    console.warn('[CAPTCHA] RECAPTCHA_SECRET_KEY not configured, skipping CAPTCHA verification')
    return {
      success: true,
      score: 1.0,
      action: options.expectedAction,
    }
  }

  if (!options.token) {
    return {
      success: false,
      score: 0,
      action: options.expectedAction,
      error_codes: ['missing_token'],
    }
  }

  try {
    const response = await fetch(RECAPTCHA_VERIFY_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        secret: secretKey,
        response: options.token,
      }),
    })

    const data = (await response.json()) as VerifyCaptchaResult

    // Verify the response
    if (!data.success) {
      console.error('[CAPTCHA] Verification failed:', {
        error_codes: data.error_codes,
        action: data.action,
      })
      return data
    }

    // Check if action matches
    if (data.action !== options.expectedAction) {
      console.warn('[CAPTCHA] Action mismatch:', {
        expected: options.expectedAction,
        received: data.action,
      })
      return {
        ...data,
        success: false,
        error_codes: ['action_mismatch'],
      }
    }

    // Check score threshold
    const minScore = options.minScore ?? DEFAULT_MIN_SCORE
    if (data.score < minScore) {
      console.warn('[CAPTCHA] Score below threshold:', {
        score: data.score,
        threshold: minScore,
      })
      return {
        ...data,
        success: false,
        error_codes: ['score_below_threshold'],
      }
    }

    console.log('[CAPTCHA] Verification successful:', {
      score: data.score,
      action: data.action,
    })

    return data
  } catch (error) {
    console.error('[CAPTCHA] Verification error:', error)
    return {
      success: false,
      score: 0,
      action: options.expectedAction,
      error_codes: ['verification_error'],
    }
  }
}

/**
 * Get the reCAPTCHA site key for client-side rendering
 */
export function getCaptchaSiteKey(): string {
  const siteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY

  if (!siteKey) {
    console.warn('[CAPTCHA] NEXT_PUBLIC_RECAPTCHA_SITE_KEY not configured')
    return ''
  }

  return siteKey
}

/**
 * Check if CAPTCHA is enabled
 */
export function isCaptchaEnabled(): boolean {
  return !!(process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY && process.env.RECAPTCHA_SECRET_KEY)
}
