# iOS build 54: web commerce separation

Date: 2026-12-03. Version: 1.0 (54).

The iOS production target sets `__WEB_ADMIN__` to false. The build removes
commercial preview JSX, marketing interactions, web subscription UI, web checkout
catalogs and student checkout URLs. Web builds retain these capabilities. No
post-build replacement or obfuscation is used.

The real iOS subscription route directly renders NativeIosSubscriptionPanel;
its verified account-bound StoreKit access flow is unchanged. The public demo
keeps its read-only subscription view and does not initiate transactions.

## Requested search

After `node scripts/build-ios.mjs`, a case-insensitive literal scan of all five
`dist-ios/assets/*.js` files returned:

```text
pagamento.coachfitpro.com.br: 0
cartpanda: 0
lastlink: 0
preview=vendas: 0
Admin Master: 0
JavaScript files checked: 5
```

The automated gate checks 25 admin/commercial markers, including preview markup,
across all emitted JS/HTML/maps. It fails on absent JS or any forbidden match.
The web test requires all 25 markers to remain present. Component rendered-length
checks prove WebSubscriptionPanel and the two admin components are excluded from
iOS, not merely inaccessible through navigation.

## Local verification

- Main suite: 554 passed.
- Subscription suite: 138 passed.
- Production separation: 5 passed; review compliance: 8 passed.
- Lint: theme check and 6 tests passed.
- `pnpm typecheck`: passed (repository's lightweight check, not full TypeScript).
- Both production web and iOS-target browser smoke: 15 demo screens, student
  preview, reload and exit, zero console errors, zero demo backend requests.
- iOS-target smoke also verifies that the legacy `?preview=vendas` URL shows
  login without mounting commercial preview content.

These checks do not replace physical iPhone/iPad testing or App Review approval.
Remote verify/archive/upload results are recorded separately after execution.
