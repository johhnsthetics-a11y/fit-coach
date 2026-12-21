import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import { createIosAccessGuard, isAppleSubscriptionProvider } from '../src/iosAccessState.js'

test('Old refresh cannot override a later purchase or refresh', () => {
  const guard = createIosAccessGuard()
  guard.setAccount('a')
  const beforePurchase = guard.begin('a')
  assert.equal(guard.acceptUpdate('a'),true)
  assert.equal(guard.isCurrent(beforePurchase),false)
  const first = guard.begin('a')
  const second = guard.begin('a')
  assert.equal(guard.isCurrent(first),false)
  assert.equal(guard.isCurrent(second),true)
})
test('Account change and logout invalidate all prior results, including A to B to A', () => {
  const guard = createIosAccessGuard()
  guard.setAccount('a')
  const old = guard.begin('a')
  guard.setAccount('b')
  assert.equal(guard.acceptUpdate('a'),false)
  assert.equal(guard.begin('a'),null)
  guard.setAccount('a')
  assert.equal(guard.isCurrent(old),false)
  const current = guard.begin('a')
  guard.setAccount('')
  assert.equal(guard.isCurrent(current),false)
})
test('Only actual Apple billing providers bypass no independent grants or web payments', () => {
  for (const provider of ['apple','appstore','app_store','storekit',' Apple ']) assert.equal(isAppleSubscriptionProvider(provider),true)
  for (const provider of ['apple_review','qa_fixture','cartpanda','manual_grant','unknown','']) assert.equal(isAppleSubscriptionProvider(provider),false)
})
test('App and panel use stale-result and Apple cache guards', () => {
  const app=fs.readFileSync(new URL('../src/App.jsx',import.meta.url),'utf8')
  const panel=fs.readFileSync(new URL('../src/NativeIosSubscriptionPanel.jsx',import.meta.url),'utf8')
  assert.match(app,/nativeIosAccessGuard\.current\.isCurrent\(verification\)/)
  assert.match(app,/nativeIosAccessGuard\.current\.acceptUpdate/)
  assert.match(app,/isNativeIosApp\(\) && isAppleSubscriptionProvider\(data\.coachSubscription\?\.provider\)/)
  assert.match(panel,/isAppleSubscriptionProvider\(subscription\?\.provider\) \? null : subscription/)
})
