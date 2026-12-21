export interface StoreProduct {
  id: string
  displayName: string
  description: string
  displayPrice: string
}

export interface CoachFitStoreKitPlugin {
  requestReview(): Promise<{ shown: boolean }>
}
