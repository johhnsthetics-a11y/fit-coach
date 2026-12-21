export function isAppleSubscriptionProvider(provider) {
  return ['apple', 'appstore', 'app_store', 'storekit'].includes(String(provider || '').trim().toLowerCase())
}

// A purchase, account switch or newer refresh invalidates earlier async results.
export function createIosAccessGuard() {
  let accountId = ''
  let version = 0
  return {
    setAccount(next) {
      if (accountId !== next) { accountId = next; version++ }
    },
    begin(id) { return id === accountId ? { accountId, version: ++version } : null },
    isCurrent(request) { return Boolean(request && request.accountId === accountId && request.version === version) },
    acceptUpdate(id) {
      if (id !== accountId) return false
      version++
      return true
    },
  }
}
