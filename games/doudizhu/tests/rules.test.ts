import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Landlords } from '../shared/rules'
import { rank } from '../shared/cards'
const players = ['甲', '乙', '丙'].map((id) => ({ id, name: id }))
function table() {
  const game = new Landlords(players)
  const s = game.state
  const who = () => s.seats[s.turn].id
  const act = (type: string, cards: number[] = [], bid = 0) =>
    game.input(who(), { type, bid, cards, revision: s.revision })
  const hand = () => game.viewFor(who()).state.hand
  return { game, s, who, act, hand }
}
test('三人发牌不重，底牌、余牌及对手手牌不会提前下发，全不叫重发', () => {
  const { game, s, act, hand } = table()
  const hands = players.flatMap((p) => game.viewFor(p.id).state.hand)
  assert.equal(new Set(hands).size, 51)
  assert.equal(hand().length, 17)
  assert.deepEqual(s.hand, [])
  assert.deepEqual(s.bottom, [])
  assert.deepEqual(s.remaining, [])
  assert.deepEqual(game.viewFor('未知').state.hand, [])
  for (let i = 0; i < 3; i++) act('bid')
  assert.equal(s.deal, 2)
  act('bid', [], 1)
  const rev = s.revision
  act('bid', [], 1)
  act('bid', [], 4)
  assert.equal(s.revision, rev)
  const landlord = s.turn
  act('bid', [], 2)
  act('bid')
  assert.equal(s.landlord, landlord)
  assert.equal(s.turn, landlord)
  assert.equal(hand().length, 20)
  assert.equal(new Set(players.flatMap((p) => game.viewFor(p.id).state.hand)).size, 54)
  assert.ok(s.bottom.every((c) => hand().includes(c)))
})
test('拒绝越权、重复、过期和不合法的牌，连续两次不出恢复领牌权', () => {
  const { game, s, act, who, hand } = table()
  act('bid', [], 3)
  const id = who(),
    revision = s.revision
  const cards = hand()
  const other = s.seats[(s.turn + 1) % 3].id
  game.input(other, { type: 'play', cards: [cards[0]], revision })
  game.input(id, { type: 'play', cards: [cards[0]], revision: revision - 1 })
  act('pass')
  act('play', [cards[0], cards[0]])
  act('play', [game.viewFor(other).state.hand[0]])
  assert.equal(s.revision, revision)
  act('play', [cards[0]])
  assert.equal(s.seats[s.landlord].count, 19)
  act('pass')
  act('pass')
  assert.equal(s.previous, undefined)
  assert.equal(who(), id)
  game.rename(id, '小金')
  assert.equal(s.seats[s.turn].name, '小金')
})
test('春天、反春、地主与农民得分结算', () => {
  for (const spring of [true, false]) {
    const { s, act, hand } = table()
    act('bid', [], 3)
    if (!spring) {
      const low = hand().at(-1)!
      act('play', [low])
      if (rank(hand()[0]) <= rank(low)) act('pass')
      assert.ok(rank(hand()[0]) > rank(low))
    }
    const first = s.turn
    for (let i = 0; i < 70 && !s.winner; i++) {
      if (s.turn === first) act('play', [hand()[0]])
      else act('pass')
    }
    assert.equal(s.spring, spring ? '春天' : '反春')
    assert.equal(s.winner, spring ? '地主' : '农民')
    assert.equal(s.seats[s.landlord].score, spring ? 12 : -12)
    assert.equal(
      s.seats.reduce((sum, p) => sum + p.score, 0),
      0,
    )
    assert.equal(s.remaining[first].length, 0)
  }
})
test('双人补位、取消托管、超时、离席接管，每局可完成且分数守恒', () => {
  for (let i = 0; i < 20; i++) {
    const game = new Landlords(players.slice(0, 2), 1)
    const s = game.state
    assert.equal(s.seats[2].bot, true)
    game.input('甲', { revision: s.revision, type: 'auto', active: true })
    assert.ok(s.seats[0].auto)
    game.input('甲', { revision: s.revision, type: 'auto', active: false })
    assert.ok(!s.seats[0].auto)
    game.remove('乙')
    assert.equal(s.seats[1].bot, true)
    for (let j = 0; j < 200 && !game.finished(); j++) game.step(15000)
    assert.ok(game.finished())
    assert.equal(s.seats[s.turn].count, 0)
    assert.equal(
      s.seats.reduce((sum, p) => sum + p.score, 0),
      0,
    )
  }
})
