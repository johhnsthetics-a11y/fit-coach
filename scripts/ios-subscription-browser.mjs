import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import http from 'node:http'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
const require = createRequire(import.meta.url)
const { build } = createRequire(require.resolve('vite'))('esbuild')
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright-core')
const root = fileURLToPath(new URL('../', import.meta.url))
const output = path.resolve(root, '__qa-output/brl-cycle-subscription')
fs.mkdirSync(output, {recursive:true})
const bridge = `
export const IOS_PRODUCT_IDS={mensal:'br.com.coachfitpro.ios.profissional.mensal',semestral:'br.com.coachfitpro.ios.profissional.semestral',anual:'br.com.coachfitpro.ios.profissional.anual'};
export const loadIosProducts=async()=>{
  window.nativeCalls.push('products');
  if(window.scenario==='demo-unavailable') throw Error('StoreKit indisponivel no teste');
  const demo=window.scenario==='demo';
  if(window.scenario==='usd') return Object.entries(IOS_PRODUCT_IDS).map(([planId,id],i)=>({id,planId,displayPrice:['$9.99','$49.99','$79.99'][i],priceAmount:['9.99','49.99','79.99'][i],currencyCode:'USD',storefrontCountryCode:'USA',introductoryOfferAvailable:false}));
  return Object.entries(IOS_PRODUCT_IDS).map(([planId,id],i)=>({id,planId,displayPrice:demo?['R$ 59,90','R$ 249,90','R$ 369,00'][i]:['R$ 49,90','R$ 239,90','R$ 359,00'][i],priceAmount:demo?['59.90','249.90','369.00'][i]:['49.90','239.90','359.00'][i],currencyCode:'BRL',storefrontCountryCode:'BRA',introductoryOfferAvailable:false}));
};
export async function getIosEntitlements(accountId){
  window.nativeCalls.push('entitlements');
  if(sessionStorage.deliveryOutstanding && !window.retryDelivered) throw new Error('Falha de rede simulada. Atualize o status.');
  const active=window.retryDelivered===true;
  return {reconciled:true,active,entitlements:active?[{id:'123',originalId:'100',accountId,productId:IOS_PRODUCT_IDS.mensal,active:true,currentEntitlement:true,expirationDate:'2036-01-01T00:00:00Z'}]:[]};
}
export async function purchaseIosPlan(){
  window.purchaseCount++;
  if(window.scenario==='cancel')return {cancelled:true};
  if(window.scenario==='pending')return {pending:true};
  sessionStorage.deliveryOutstanding='yes';return {active:false,awaitingServerSync:true};
}
export const restoreIosPurchases=(id)=>{window.nativeCalls.push('restore');return getIosEntitlements(id)};
export function watchIosTransactions(id,callback){window.nativeCalls.push('watch');window.nativeChanged=callback;return ()=>{window.nativeChanged=()=>{}};}
`
const result = await build({stdin:{contents:`import React from 'react';import {createRoot} from 'react-dom/client';import Panel from './src/NativeIosSubscriptionPanel.jsx';
  window.unlocks=[];window.nativeCalls=[];window.purchaseCount=0;window.scenario=new URLSearchParams(location.search).get('scenario');
  const subscription=['grant','stale-apple'].includes(window.scenario)?{status:'active',provider:window.scenario==='grant'?'apple_review':'apple',currentPeriodEndsAt:'2036-01-01T00:00:00Z'}:undefined;
  createRoot(document.getElementById('root')).render(<Panel accountId="11111111-1111-4111-8111-111111111111" demoMode={window.scenario.startsWith('demo')} subscription={subscription} onNativeEntitlementChange={v=>window.unlocks.push(v)}/>);`,loader:'jsx',resolveDir:root},
  bundle:true,write:false,jsx:'automatic',format:'iife',logLevel:'silent',define:{'process.env.NODE_ENV':'"production"'},
  plugins:[{name:'simulated-native',setup(api){
    api.onResolve({filter:/\/iosStoreKit$/},()=>({path:'bridge',namespace:'mock'}))
    api.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:bridge,loader:'js'}))
    api.onLoad({filter:/\.css$/},()=>({contents:'',loader:'js'}))
  }}]})
const server = http.createServer((request,response)=>{
  const url=new URL(request.url,'http://localhost')
  if(url.pathname==='/bundle.js'){response.setHeader('Content-Type','text/javascript');response.end(result.outputFiles[0].text);return}
  if(url.pathname==='/styles.css'){response.setHeader('Content-Type','text/css');response.end(fs.readFileSync(path.join(root,'src/index.css'),'utf8')+'\n'+fs.readFileSync(path.join(root,'src/nativeIosSubscription.css'),'utf8'));return}
  if(url.pathname==='/assets/fit-coach-logo.png'){response.setHeader('Content-Type','image/png');response.end(fs.readFileSync(path.join(root,'public/assets/fit-coach-logo.png')));return}
  if(url.pathname!=='/'){response.writeHead(404).end();return}
  const theme=url.searchParams.get('theme')==='dark'?'dark':'light'
  response.setHeader('Content-Type','text/html;charset=utf-8')
  response.end(`<!doctype html><html lang="pt-BR" data-theme="${theme}"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/styles.css"><style>body{margin:0;font-family:Arial}#root{padding:12px}aside{padding:12px;background:#702200!important;color:white!important;font:14px Arial!important}</style><body class="coach-auth-shell app-theme-${theme}"><aside>SIMULACAO LOCAL / SEM COMPRA APPLE REAL</aside><div id="root"></div><script src="/bundle.js"></script></body></html>`)
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
const origin=`http://127.0.0.1:${server.address().port}`
let browser
const results=[]
try{
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH || (process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined)})
  for(const theme of ['light','dark'])for(const width of [320,390,820]){
    const context=await browser.newContext({viewport:{width,height:1000},locale:'pt-BR'})
    await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort())
    const page=await context.newPage()
    const errors=[]
    page.on('pageerror',error=>errors.push(String(error)))
    const open=async scenario=>{
      await page.goto(`${origin}/?${new URLSearchParams({theme,scenario})}`)
      await page.waitForFunction(()=>document.querySelector('[aria-label="Resumo da assinatura atual"]')?.getAttribute('aria-busy')==='false')
    }
    const button=()=>page.getByRole('button',{name:'Assinar plano Mensal pela App Store'})
    const catalogPrices=['R$ 49,90','R$ 239,90','R$ 359,00']
    const assertCatalog=async()=>assert.deepEqual(await page.locator('.subscription-cycle-option strong').allTextContents(),catalogPrices)
    await open('usd')
    await assertCatalog()
    assert.equal(await page.locator('.subscription-cycle-option').filter({hasText:'Preço de referência no Brasil'}).count(),3)
    for(const [index,price] of ['US$ 9,99','US$ 49,99','US$ 79,99'].entries()){
      await page.locator('label.subscription-cycle-option').nth(index).click()
      assert.equal(await page.getByRole('radio').nth(index).isChecked(),true)
      const summary=await page.locator('.subscription-selection-heading strong').innerText()
      assert.equal(summary.replace(/[\u00a0\u202f]/g,' '),price)
      assert.equal(await page.locator('.subscription-cycle-option').nth(index).locator('small').filter({hasText:'App Store:'}).count(),1)
    }
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false)
    assert.equal(await page.locator('.subscription-cycle-title').evaluateAll(nodes=>nodes.every(node=>{
      const range=document.createRange();range.selectNodeContents(node)
      return range.getBoundingClientRect().right<=node.closest('.subscription-cycle-option').getBoundingClientRect().right-2
    })),true,'Cycle titles must fit their cards')
    assert.equal(await page.locator('.subscription-selection-heading > strong').evaluate(node=>{
      const range=document.createRange();range.selectNodeContents(node)
      return range.getClientRects().length
    }),1,'The purchase price must not split across lines')
    assert.equal(await page.evaluate(()=>window.purchaseCount),0)
    await page.screenshot({path:path.join(output,`brl-cycles-usd-${width}-${theme}-SIMULATION.png`),fullPage:true})
    await open('demo')
    await page.getByText('R$ 59,90', {exact:true}).first().waitFor()
    await assertCatalog()
    assert.equal(await page.getByRole('radio').count(),3)
    assert.equal(await button().isDisabled(),true)
    await page.getByText('Já assinou ou precisa de ajuda?',{exact:true}).click()
    assert.equal(await page.getByRole('button',{name:'Restaurar compras',exact:true}).isDisabled(),true)
    await page.locator('label.subscription-cycle-option').nth(2).click()
    assert.equal(await page.getByRole('radio').nth(2).isChecked(),true)
    assert.equal(await page.getByRole('button',{name:'Assinar plano Anual pela App Store'}).isDisabled(),true)
    assert.ok((await page.locator('#root').innerText()).includes('Renovação anual'))
    assert.equal(await page.locator('.native-ios-legal a').count(),2)
    assert.deepEqual(await page.evaluate(()=>window.nativeCalls),['products'])
    assert.equal(await page.evaluate(()=>window.purchaseCount),0)
    assert.deepEqual(await page.evaluate(()=>window.unlocks),[])
    await page.screenshot({path:path.join(output,`demo-${width}-${theme}-SIMULATION.png`),fullPage:true})
    await open('demo-unavailable')
    await page.getByRole('alert').filter({hasText:'StoreKit indisponivel'}).waitFor()
    assert.equal(await page.getByRole('radio').count(),3)
    assert.equal(await button().isDisabled(),true)
    await assertCatalog()
    assert.equal(await page.locator('.subscription-selection-heading strong').innerText(),'Preço indisponível')
    assert.deepEqual(await page.evaluate(()=>window.nativeCalls),['products'])
    await open('grant')
    await page.getByRole('heading',{name:'Conta com acesso concedido'}).waitFor()
    assert.equal(await button().count(),0)
    assert.ok((await page.locator('#root').innerText()).includes('Não há renovação automática'))
    assert.ok(!(await page.locator('#root').innerText()).includes('Gerencie a cobrança pela plataforma'))
    await page.screenshot({path:path.join(output,`grant-${width}-${theme}-SIMULATION.png`),fullPage:true})
    await open('stale-apple')
    assert.equal(await button().isEnabled(),true,'Stale Apple cache must not grant access')
    assert.equal(await page.getByText('Acesso ativo',{exact:true}).count(),0)
    await open('cancel')
    await button().click()
    await page.getByText('Compra cancelada. Nenhuma cobrança foi concluída.',{exact:true}).waitFor()
    assert.equal(await page.evaluate(()=>window.unlocks.includes(true)),false)
    await open('pending')
    await button().click()
    await page.getByText('A Apple ainda não aprovou esta tentativa.',{exact:false}).waitFor()
    assert.equal(await button().isDisabled(),true)
    await page.evaluate(()=>{window.retryDelivered=true;window.nativeChanged()})
    await page.waitForFunction(()=>window.unlocks.includes(true))
    await page.evaluate(()=>sessionStorage.clear())
    await open('server')
    await button().click()
    await page.getByText('Compra confirmada pela Apple. Estamos aguardando',{exact:false}).waitFor()
    assert.equal(await button().isDisabled(),true)
    assert.equal(await page.getByRole('button',{name:'Confirmei que foi cancelada — tentar novamente'}).count(),0)
    assert.equal(await page.evaluate(()=>window.unlocks.includes(true)),false)
    await page.reload()
    await page.getByRole('alert').filter({hasText:'Falha de rede simulada'}).waitFor()
    assert.equal(await button().isDisabled(),true)
    await page.screenshot({path:path.join(output,`sync-pending-${width}-${theme}-SIMULATION.png`),fullPage:true})
    await page.evaluate(()=>{window.retryDelivered=true;window.nativeChanged()})
    await page.waitForFunction(()=>window.unlocks.includes(true))
    assert.equal(await page.evaluate(()=>window.purchaseCount),0,'Recovery must not buy again')
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false)
    assert.deepEqual(errors,[])
    results.push({theme,width,granted:true,cancelled:true,pendingEventRecovery:true,restartDeliveryRecovery:true,noDuplicatePurchase:true})
    await context.close()
  }
  fs.writeFileSync(path.join(output,'browser-results.json'),JSON.stringify({simulationOnly:true,results},null,2))
  console.log(JSON.stringify({passed:results.length,output}))
}finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve))}
