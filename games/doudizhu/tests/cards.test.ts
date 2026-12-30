import { test } from 'node:test'
import assert from 'node:assert/strict'
import { beats, choices, identify, faces, type Kind } from '../shared/cards'
// 用 T、X、Y 表示 10、小王、大王。
function cards(text: string) {
  const used = faces.map(() => 0)
  return [...text].map((ch) => {
    const i = '3456789TJQKA2XY'.indexOf(ch)
    return i === 14 ? 53 : i === 13 ? 52 : i * 4 + used[i]++
  })
}
const play = (text: string) => identify(cards(text))!
test('斗地主牌型、主点与长度比较', () => {
  const cases: Record<Kind, string> = {
    单张: 'X',
    对子: '22',
    三张: 'AAA',
    三带一: '444Y',
    三带二: '33322',
    顺子: 'TJQKA',
    连对: '334455',
    飞机: '333444',
    飞机带单: '33344466',
    飞机带对: '3334445566',
    四带二: '5555XY',
    四带两对: '33334455',
    炸弹: '2222',
    王炸: 'XY',
  }
  for (const [kind, text] of Object.entries(cases)) {
    assert.equal(play(text)?.kind, kind)
    assert.ok(
      choices(cards(text)).some((m) => m.cards.length === text.length),
      text,
    )
  }
  for (const text of [
    '',
    '3456',
    'JQKA2',
    'AA22XX',
    '3344',
    'QQQKKK222',
    '33344445',
    '33334444',
    '4445556789',
    '33445566772',
  ])
    assert.equal(play(text), undefined, text)
  for (const invalid of [[0, 0], [-1], [54], [1.5]]) assert.equal(identify(invalid), undefined)
  assert.ok(beats(play('4443'), play('333Y')))
  assert.ok(beats(play('44455567'), play('333444XY')))
  assert.ok(beats(play('5555'), play('33344455')))
  assert.ok(beats(play('XY'), play('2222')))
  assert.ok(!beats(play('3333'), play('XY')))
  assert.ok(!beats(play('456789'), play('34567')))
  assert.ok(!beats(play('Y'), play('33')))
  assert.ok(!beats(play('45678'), play('45678')))
})
test('提示能拆牌、比较炸弹，不提供无效跟牌', () => {
  const hand = cards('444555667778888XY')
  for (const last of [
    '3',
    '33',
    '3334',
    '33355',
    '34567',
    '334455',
    '333444',
    '333444XY',
    '3334446677',
    '333344',
    '33334455',
    '4444',
    'XY',
  ]) {
    const prev = play(last)
    const options = choices(hand, prev)
    for (const option of options) {
      assert.ok(beats(identify(option.cards)!, prev))
      assert.ok(option.cards.every((c) => hand.includes(c)))
    }
    if (last === 'XY') assert.equal(options.length, 0)
    else assert.ok(options.length > 0)
  }
  assert.deepEqual(choices(cards('3334'), play('A')), [])
})
