import test from 'node:test'
import assert from 'node:assert/strict'
import { communityInitials, groupComments, rankingLevel, rankingProgress, relativeTime } from '../src/communitySocial.js'

test('relative times handle recent and invalid dates', () => {
  const now = Date.parse('2026-12-01T12:00:00Z')
  assert.equal(relativeTime('2026-12-01T11:55:00Z', now), 'há 5 min')
  assert.equal(relativeTime('2026-12-01T09:00:00Z', now), 'há 3 h')
  assert.equal(relativeTime('invalid', now), '')
})
test('ranking seals follow the existing XP thresholds', () => {
  assert.equal(rankingLevel(449), 'Selo Bronze')
  assert.equal(rankingLevel(450), 'Selo Prata')
  assert.equal(rankingLevel(900), 'Selo Ouro')
  assert.equal(rankingLevel(1600), 'Selo Diamante')
  assert.equal(rankingLevel(2600), 'Elite Coach Fit')
})
test('comment replies stay with their parent and initials are stable', () => {
  const roots = groupComments([{ id: 'a' }, { id: 'b', parent_id: 'a' }, { id: 'c' }])
  assert.deepEqual(roots[0].replies.map(item => item.id), ['b'])
  assert.equal(roots.length, 2)
  assert.equal(communityInitials('Marina Lima'), 'ML')
})

test('personal progress respects level boundaries and the final level', () => {
  assert.deepEqual(rankingProgress(225), { level: 'Selo Bronze', nextLevel: 'Selo Prata', remaining: 225, percent: 50 })
  assert.equal(rankingProgress(450).percent, 0)
  assert.equal(rankingProgress(1600).nextLevel, 'Elite Coach Fit')
  assert.deepEqual(rankingProgress(3000), { level: 'Elite Coach Fit', nextLevel: null, remaining: 0, percent: 100 })
})
