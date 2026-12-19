// App Store review shortcut.
// Primary: opens the App Store product page on "Write a Review".
// Fallback: native StoreKit review prompt (AppStore.requestReview / SKStoreReviewController),
// which TestFlight builds cannot show. The call itself never fails the app.
import { Capacitor, registerPlugin } from '@capacitor/core'

// Numeric App Store ID of Coach Fit Pro (App Store Connect > App Information > Apple ID).
export const APP_STORE_APP_ID = '6827708756'
const CoachFitStoreKit = registerPlugin('CoachFitStoreKit')

export function isAppStoreReviewAvailable() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios'
}

export function getAppStoreReviewUrl() {
  if (!/^\d{6,}$/.test(APP_STORE_APP_ID)) return ''
  return `itms-apps://apps.apple.com/app/id${APP_STORE_APP_ID}?action=write-review`
}

export async function requestAppStoreReview() {
  if (!isAppStoreReviewAvailable()) return { ok: false, reason: 'unsupported' }
  const url = getAppStoreReviewUrl()
  if (url) {
    try {
      window.location.href = url
      return { ok: true, reason: 'opened' }
    } catch { /* fall back to the native prompt */ }
  }
  try {
    const result = await CoachFitStoreKit.requestReview()
    if (result?.shown === false) return { ok: false, reason: 'unavailable' }
    return { ok: true, reason: 'shown' }
  } catch {
    return { ok: false, reason: 'error' }
  }
}
