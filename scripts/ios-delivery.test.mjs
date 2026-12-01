import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
const require = createRequire(import.meta.url)
const { build } = createRequire(require.resolve('vite'))('esbuild')
const accountId = '11111111-1111-4111-8111-111111111111'
const productId = 'br.com.coachfitpro.ios.profissional.mensal'
const transaction = { id:'123', originalId:'100', accountId, productId,
  active:true, currentEntitlement:true, expirationDate:'2036-01-01T00:00:00Z' }
const product = { id:productId, planId:'mensal', priceAmount:'49.90', displayPrice:'R$ 49,90',
  currencyCode:'BRL', storefrontCountryCode:'BRA', introductoryOfferAvailable:false }
let sequence = 0
async function fixture(options = {}) {
  const calls = []
  const bridge = {
    getEntitlements: async () => { if(options.readNative) return options.readNative(); return {entitlements:options.entitlements || []} },
    getPendingTransactions: async () => ({transactions:options.unfinished || []}),
    purchase: async () => options.purchase || ({purchased:true, verified:true, transaction}),
    restorePurchases: async () => calls.push('restore'),
    finishTransaction: async args => { calls.push(['finish',args]); return {finished:true} },
    addListener: async (event, callback) => { bridge.emit = callback; return {remove:async () => calls.push('remove')} },
  }
  const key = `__iosDeliveryTest${sequence++}`
  globalThis[key] = { bridge, sync:async id => {
    calls.push(['sync',id])
    if (options.failure) throw new Error('server unavailable')
    return options.reply || {ok:true,active:true,reconciledOriginalTransactionIds:['100'],activeOriginalTransactionIds:['100']}
  } }
  const result = await build({entryPoints:[fileURLToPath(new URL('../src/iosStoreKit.js',import.meta.url))],
    bundle:true,write:false,platform:'node',format:'esm',logLevel:'silent',plugins:[{
      name:'native-boundaries',setup(api) {
        api.onResolve({filter:/^(?:@capacitor\/core|\.\/supabaseApi)$/},args=>({path:args.path,namespace:'mock'}))
        api.onLoad({filter:/.*/,namespace:'mock'},args=>({contents:args.path==='@capacitor/core'
          ? `export const Capacitor={isNativePlatform:()=>true,getPlatform:()=>'ios'};export const registerPlugin=()=>globalThis.${key}.bridge;`
          : `export const syncRemoteAppleSubscriptionEntitlement=(...args)=>globalThis.${key}.sync(...args);`,loader:'js'}))
      }
    }]})
  const module = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`)
  return {module,calls,bridge}
}
test('Server failure cannot activate or finish a purchased transaction',async()=>{
  const f = await fixture({failure:true})
  const result = await f.module.purchaseIosPlan('mensal',accountId,product)
  assert.equal(result.active,false)
  assert.equal(result.awaitingServerSync,true)
  assert.equal(f.calls.some(c=>c[0]==='finish'),false)
})
test('Server inactive result cannot activate, but an acknowledged terminal transaction can finish',async()=>{
  const f = await fixture({reply:{ok:true,active:false,reconciledOriginalTransactionIds:['100'],activeOriginalTransactionIds:[]}})
  const result = await f.module.purchaseIosPlan('mensal',accountId,product)
  assert.equal(result.active,false)
  assert.equal(f.calls.filter(c=>c[0]==='finish').length,1)
})
test('Only acknowledged delivery finishes, after server persistence',async()=>{
  const f = await fixture()
  const result = await f.module.purchaseIosPlan('mensal',accountId,product)
  assert.equal(result.active,true)
  assert.equal(f.calls[0][0],'sync')
  assert.deepEqual(f.calls.find(c=>c[0]==='finish')[1],{accountId,transactionId:'123'})
})
test('An unacknowledged server response never finishes or unlocks',async()=>{
  const f = await fixture({reply:{ok:true,active:true}})
  const result = await f.module.purchaseIosPlan('mensal',accountId,product)
  assert.equal(result.active,false)
  assert.equal(result.awaitingServerSync,true)
  assert.equal(f.calls.some(c=>c[0]==='finish'),false)
})
test('Empty native entitlements still trigger server reconciliation',async()=>{
  const f = await fixture({reply:{ok:true,active:false,reconciledOriginalTransactionIds:[],activeOriginalTransactionIds:[]}})
  const result = await f.module.getIosEntitlements(accountId)
  assert.equal(result.active,false)
  assert.equal(f.calls.filter(c=>c[0]==='sync').length,1)
})
test('Revoked server result removes a stale native active entitlement',async()=>{
  const f = await fixture({entitlements:[transaction],reply:{ok:true,active:false,reconciledOriginalTransactionIds:['100'],activeOriginalTransactionIds:[]}})
  const result = await f.module.getIosEntitlements(accountId)
  assert.equal(result.active,false)
  assert.deepEqual(result.entitlements,[])
})
test('Unfinished transaction recovers after restart and only then finishes',async()=>{
  const f = await fixture({entitlements:[transaction],unfinished:[transaction]})
  const result = await f.module.getIosEntitlements(accountId)
  assert.equal(result.active,true)
  assert.equal(f.calls.filter(c=>c[0]==='finish').length,1)
})
test('Unfinished transaction for another account is never acknowledged or delivered',async()=>{
  const f = await fixture({unfinished:[{...transaction,accountId:'22222222-2222-4222-8222-222222222222'}]})
  const result = await f.module.getIosEntitlements(accountId)
  assert.equal(result.active,false)
  assert.equal(f.calls.some(c=>c[0]==='finish'),false)
})
test('Cancelled or pending purchase does not synchronize or finish',async()=>{
  for (const purchase of [{cancelled:true},{pending:true}]) {
    const f = await fixture({purchase})
    const result = await f.module.purchaseIosPlan('mensal',accountId,product)
    assert.notEqual(result.active,true)
    assert.deepEqual(f.calls,[])
  }
})
test('Server-owned access missing from native snapshot blocks another purchase without inventing native proof',async()=>{
  const f = await fixture()
  const result = await f.module.getIosEntitlements(accountId)
  assert.equal(result.active,false)
  assert.equal(result.serverActive,true)
  assert.equal(result.awaitingEntitlementSync,true)
  assert.deepEqual(result.entitlements,[])
})
test('Native events ignore foreign accounts and stop after cleanup',async()=>{
  const f = await fixture()
  let updates=0
  const stop=f.module.watchIosTransactions(accountId,()=>updates++)
  await Promise.resolve()
  f.bridge.emit({accountId:'22222222-2222-4222-8222-222222222222'})
  assert.equal(updates,0)
  f.bridge.emit({accountId})
  assert.equal(updates,1)
  stop()
  f.bridge.emit({accountId})
  assert.equal(updates,1)
  assert.ok(f.calls.includes('remove'))
})
test('App and panel share one complete refresh, not independent stale snapshots',async()=>{
  let release
  let reads=0
  const f=await fixture({readNative:async()=>{
    reads++
    await new Promise(resolve=>{release=resolve})
    return {entitlements:[transaction]}
  }})
  const first=f.module.getIosEntitlements(accountId)
  const second=f.module.getIosEntitlements(accountId)
  await Promise.resolve()
  assert.equal(reads,1)
  release()
  const [a,b]=await Promise.all([first,second])
  assert.deepEqual(a,b)
})
test('An old refresh cannot return inactive after a purchase has delivered access',async()=>{
  let release
  let reads=0
  const f=await fixture({readNative:async()=>{
    if (++reads===1) await new Promise(resolve=>{release=resolve})
    return {entitlements:[]}
  },reply:{ok:true,active:true,reconciledOriginalTransactionIds:['100'],activeOriginalTransactionIds:['100']}})
  const old=f.module.getIosEntitlements(accountId)
  const rejected=assert.rejects(old,/atualiz|mudou|recente/i)
  const purchasing=f.module.purchaseIosPlan('mensal',accountId,product)
  release()
  await rejected
  const purchase=await purchasing
  assert.equal(purchase.active,true)
})
test('Native transaction observation and acknowledgement are account scoped',()=>{
  const swift = fs.readFileSync(new URL('../plugins/coachfit-storekit/ios/Sources/CoachFitStoreKit/CoachFitStoreKitPlugin.swift',import.meta.url),'utf8')
  const purchase = swift.slice(swift.indexOf('@objc func purchase('),swift.indexOf('@objc func restorePurchases('))
  assert.doesNotMatch(purchase,/await transaction\.finish\(\)/)
  assert.match(swift,/Transaction\.updates/)
  assert.match(swift,/Transaction\.unfinished/)
  assert.match(swift,/@objc func finishTransaction/)
  const conflict = swift.slice(swift.indexOf('private func hasActiveCoachFitSubscriptionLinkedToAnotherAccount'),swift.indexOf('private func transactionDictionary'))
  assert.doesNotMatch(conflict,/expiry > now|let expiry =/)
})
