import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { swapShowcasePositions } from '../src/showcaseCarousel.js'

test('selecting a phone swaps only its position with the centered phone', () => {
  const initial = ['left', 'center', 'right']
  const afterLeft = swapShowcasePositions(initial, 0)

  assert.deepEqual(afterLeft, ['center', 'left', 'right'])
  assert.deepEqual(swapShowcasePositions(afterLeft, 2), ['right', 'left', 'center'])
  assert.deepEqual(initial, ['left', 'center', 'right'])
})

test('selecting the centered phone leaves the positions unchanged', () => {
  assert.deepEqual(swapShowcasePositions(['left', 'center', 'right'], 1), ['left', 'center', 'right'])
  assert.deepEqual(swapShowcasePositions(['left', 'center', 'right'], 3), ['left', 'center', 'right'])
})

test('interactive phones stay keyboard-clickable and keep the separate float motion', async () => {
  const app = await readFile(new URL('../src/App.jsx', import.meta.url), 'utf8')
  const css = await readFile(new URL('../src/build46-sales-showcase-v0.css', import.meta.url), 'utf8')

  assert.match(app, /cfa-phone[^\n]*position-\$\{position\}/)
  assert.match(app, /role="button"[\s\S]*onClick=\{selectScreen\}[\s\S]*onKeyDown=/)
  assert.doesNotMatch(app, /sales-phone-mockup sales-showcase-float/)
  assert.match(css, /@keyframes cfaPulse[\s\S]*?translate:\s*0 -6px/)
  assert.match(css, /\.position-left \.cfa-frame\s*\{[^}]*animation-delay:\s*-1\.6s/s)
  assert.match(css, /\.position-right \.cfa-frame\s*\{[^}]*animation-delay:\s*-3\.2s/s)
})

test('showcase keeps only the three floating phones without auxiliary cards', async () => {
  const app = await readFile(new URL('../src/App.jsx', import.meta.url), 'utf8')
  const css = await readFile(new URL('../src/index.css', import.meta.url), 'utf8')
  const start = app.indexOf('function SalesPhoneShowcase()')
  const end = app.indexOf('\nfunction ', start + 1)
  const showcase = app.slice(start, end)

  assert.doesNotMatch(showcase, /sales-showcase-metric|sales-floating-badge|sales-showcase-float|sales-showcase-pulse/)
  assert.doesNotMatch(css, /@keyframes salesShowcasePulse|\.sales-showcase-pulse-/)
  assert.match(app, /className="sales-hero-benefit-line[^"]*"/)
  assert.match(css, /\.sales-hero-benefit-line\s*\{[^}]*font-size:\s*clamp\(/)
})

test('desktop showcase fills its column with balanced phone proportions', async () => {
  const css = await readFile(new URL('../src/index.css', import.meta.url), 'utf8')

  assert.match(css, /\.sales-page \.sales-showcase-interactive\s*\{[^}]*--showcase-phone-offset:\s*min\(26vw, 190px\)/s)
  assert.match(css, /\.sales-page \.sales-showcase-interactive\s*\{[^}]*--showcase-side-scale:\s*0\.78/s)
  assert.match(css, /\.sales-page \.sales-showcase-interactive\s*\{[^}]*min-height:\s*clamp\(35rem, 46vw, 42rem\)/s)
})

test('phone previews restore the original theme-aware mobile navigation', async () => {
  const app = await readFile(new URL('../src/App.jsx', import.meta.url), 'utf8')
  const css = await readFile(new URL('../src/build46-sales-showcase-v0.css', import.meta.url), 'utf8')

  assert.match(app, /cfa-shot cfa-shot-dark/)
  assert.match(app, /cfa-shot cfa-shot-light/)
  assert.match(css, /\.sales-theme-light \.cfa-shot-light\s*\{[^}]*display:\s*block/)
  assert.match(css, /\.sales-theme-light \.cfa-shot-dark\s*\{[^}]*display:\s*none/)
})

test('mobile side phones remain inside narrow viewports', async () => {
  const css = await readFile(new URL('../src/index.css', import.meta.url), 'utf8')

  assert.match(css, /@media \(max-width: 767px\)[\s\S]*?--showcase-phone-offset:\s*min\(24vw, 96px\)[\s\S]*?--showcase-side-scale:\s*0\.64/)
  assert.match(css, /@media \(max-width: 767px\)[\s\S]*?position-left[\s\S]*?var\(--showcase-phone-offset\)[\s\S]*?var\(--showcase-side-scale\)/)
  assert.match(css, /@media \(max-width: 767px\)[\s\S]*?position-right[\s\S]*?var\(--showcase-phone-offset\)[\s\S]*?var\(--showcase-side-scale\)/)
})

test('phone previews omit temporary status pills', async () => {
  const app = await readFile(new URL('../src/App.jsx', import.meta.url), 'utf8')
  const start = app.indexOf('function SalesPhoneShowcase()')
  const end = app.indexOf('\nfunction ', start + 1)
  const showcase = app.slice(start, end)

  assert.doesNotMatch(showcase, /'ao vivo'|'2 planos'|'hoje'/)
})

test('phone swaps animate with transforms and keep the float loop independent', async () => {
  const app = await readFile(new URL('../src/App.jsx', import.meta.url), 'utf8')
  const css = await readFile(new URL('../src/build46-sales-showcase-v0.css', import.meta.url), 'utf8')

  assert.match(app, /cfa-phone[^\n]*position-\$\{position\}/)
  assert.match(css, /\.cfa-phone\s*\{[^}]*transition:\s*transform 550ms/s)
  assert.match(css, /\.cfa-frame\s*\{[^}]*animation:\s*cfaPulse/s)
  assert.match(css, /\.cfa-phone\.position-left\s*\{[^}]*transform:\s*translate/s)
  assert.match(css, /prefers-reduced-motion: reduce[\s\S]*?\.cfa-frame\s*\{\s*animation:\s*none/)
})
