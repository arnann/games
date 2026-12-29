import { test } from 'node:test'
import assert from 'node:assert/strict'
import { aimTime } from '../shared/battle'
import { dragAim, keyboardAim, practice } from '../src/game'

const profile = { name: '测试玩家', avatar: 0 }

test('WASD 和方向键等效，空格清零', () => {
  const aim = { x: 0.4, z: -0.2 }
  for (const [letter, direction] of [
    ['KeyW', 'ArrowUp'],
    ['KeyA', 'ArrowLeft'],
    ['KeyS', 'ArrowDown'],
    ['KeyD', 'ArrowRight'],
  ]) {
    assert.deepEqual(keyboardAim(aim, letter), keyboardAim(aim, direction))
  }
  assert.deepEqual(keyboardAim(aim, 'KeyW'), { x: 0.4, z: -0.4 })
  assert.deepEqual(keyboardAim(aim, 'Space'), { x: 0, z: 0 })
  assert.equal(keyboardAim(aim, 'Tab'), undefined)
})

test('拖动距离控制力度，方向不影响力度，拉回起点取消', () => {
  const drag = (x: number, y: number) => dragAim(x, y, 800, 0.823)
  assert.deepEqual(drag(2, 3), { x: 0, z: 0 })
  assert.deepEqual(drag(40, 0), { x: 0.25, z: 0 })
  assert.deepEqual(drag(0, -80), { x: 0, z: -0.5 })
  const diagonal = drag(-48, 64)
  assert.ok(Math.abs(Math.hypot(diagonal.x, diagonal.z) - 0.5) < 1e-9)
  assert.ok(diagonal.x < 0 && diagonal.z > 0)
  assert.deepEqual(drag(400, 0), { x: 1, z: 0 })
})

test('练习等松手，发射时玩家和电脑同时滑行', () => {
  const game = practice(profile, 0)
  const state = game.match.state
  game.fire({ round: 1, x: 0, z: 0 })
  game.tick(aimTime * 2)
  assert.equal(state.left, aimTime)
  game.fire({ round: 1, x: 0, z: -0.5 })
  assert.equal(state.turn, 'move')
  assert.equal(state.chairs[0].vz, -9)
  assert.ok(state.chairs.every((c) => Math.hypot(c.vx, c.vz) > 0))
  game.tick(100)
  assert.ok(state.chairs[0].z < 5.65)
})

test('练习出局后电脑继续对战，直至结算', () => {
  const game = practice(profile, 0)
  game.fire({ round: 1, x: 0, z: 1 })
  for (let i = 0; i < 400 && !game.match.finished(); i++) game.tick(100)
  assert.equal(game.match.state.chairs[0].out, 1)
  assert.ok(game.match.finished())
})
