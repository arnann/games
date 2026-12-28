import game from '../game.json'
import { start } from './game'

start(game, (target) => {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 400
  target.append(canvas)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#268d98'
  ctx.fillRect(68, 80, 264, 264)
  ctx.fillStyle = '#67ebce'
  ctx.fillRect(68, 56, 264, 264)
})
