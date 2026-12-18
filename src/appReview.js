// App Store review shortcut.
// Uses the native StoreKit review prompt (AppStore.requestReview / SKStoreReviewController).
// Apple controls how often the prompt is shown; the call itself never fails the app.
import { Capacitor, registerPlugin } from '@capacitor/core'

const CoachFitStoreKit = registerPlugin('CoachFitStoreKit')

export function isAppStoreReviewAvailable() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios'
}

export async function requestAppStoreReview() {
  if (!isAppStoreReviewAvailable()) return { ok: false, reason: 'unsupported' }
  try {
    const result = await CoachFitStoreKit.requestReview()
    if (result?.shown === false) return { ok: false, reason: 'unavailable' }
    return { ok: true, reason: 'shown' }
  } catch {
    return { ok: false, reason: 'error' }
  }
}
