import { test } from 'node:test'
import assert from 'node:assert/strict'
import { aimTime } from '../shared/battle'
import { keyboardAim, practice } from '../src/game'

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

test('练习首回合等首次瞄准，立即发射让玩家和电脑同时滑行', () => {
  const game = practice(profile, 0)
  const state = game.match.state
  game.input({ round: 1, x: 0, z: 0 })
  game.fire()
  game.tick(aimTime * 2)
  assert.equal(state.left, aimTime)
  game.input({ round: 1, x: 0, z: -0.5 })
  game.tick(200)
  assert.ok(state.left < aimTime)
  game.fire()
  assert.equal(state.turn, 'move')
  assert.equal(state.chairs[0].vz, -9)
  assert.ok(state.chairs.every((c) => Math.hypot(c.vx, c.vz) > 0))
  game.tick(100)
  assert.ok(state.chairs[0].z < 5.65)
})

test('练习倒计时结束使用最后一次调整的方向和力度', () => {
  const game = practice(profile, 0)
  game.input({ round: 1, x: -1, z: 0 })
  game.input({ round: 1, x: 0.5, z: 0 })
  game.tick(aimTime + 50)
  const me = game.match.state.chairs[0]
  assert.ok(me.x > 0)
  assert.equal(me.z, 5.65)
})
