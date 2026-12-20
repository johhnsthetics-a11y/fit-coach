// Direct Node tests default to web; Vite replaces the flag before tree shaking.
export const WEB_COMMERCE_ENABLED = typeof __WEB_ADMIN__ === 'undefined' || __WEB_ADMIN__
