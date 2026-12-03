import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import test from 'node:test'

const infoPlist = readFileSync(new URL('../ios/App/App/Info.plist', import.meta.url), 'utf8')
const restActivityInfoPlist = readFileSync(new URL('../ios/App/CoachFitRestActivityExtension/Info.plist', import.meta.url), 'utf8')
const project = readFileSync(new URL('../ios/App/App.xcodeproj/project.pbxproj', import.meta.url), 'utf8')

test('iOS declara NSCameraUsageDescription antes de abrir captura pela câmera', () => {
  assert.match(infoPlist, /<key>NSCameraUsageDescription<\/key>\s*<string>[^<]{20,}<\/string>/)
  assert.match(infoPlist, /câmera/i)
})

test('iOS declara a finalidade do acesso a fotos da biblioteca', () => {
  assert.match(infoPlist, /<key>NSPhotoLibraryUsageDescription<\/key>\s*<string>[^<]{20,}<\/string>/)
})

test('manifesto proprio esta registrado como recurso do target App', () => {
  assert.ok(existsSync(new URL('../ios/App/App/PrivacyInfo.xcprivacy', import.meta.url)))
  const manifest = readFileSync(new URL('../ios/App/App/PrivacyInfo.xcprivacy', import.meta.url), 'utf8')
  assert.doesNotMatch(manifest, /<key>NSPrivacyAccessedAPITypes<\/key>\s*<array\s*\/>/)
  assert.doesNotMatch(manifest, /<key>NSPrivacyTrackingDomains<\/key>/)
  const resources = project.match(/504EC3021FED79650016851F \/\* Resources \*\/ = \{[\s\S]*?\n\t\t\};/)?.[0] || ''
  assert.match(resources, /PrivacyInfo\.xcprivacy in Resources/)
  assert.match(project, /fileRef = CF5400020000000000000001/)
  assert.match(project, /CF5400020000000000000001 \/\* PrivacyInfo\.xcprivacy \*\/ = \{isa = PBXFileReference;/)
})

test('Debug e Release do app usam o Info.plist com a justificativa de câmera', () => {
  const appTargetSettings = project.match(/INFOPLIST_FILE = App\/Info\.plist;/g) ?? []
  assert.ok(appTargetSettings.length >= 2, 'o app iOS deve usar App/Info.plist em Debug e Release')
})

test('a extensão Live Activity declara o nome exigido no Info.plist do appex', () => {
  assert.match(restActivityInfoPlist, /<key>CFBundleDisplayName<\/key>\s*<string>Coach Fit Pro Rest<\/string>/)
  assert.match(project, /INFOPLIST_FILE = CoachFitRestActivityExtension\/Info\.plist;/)
})
