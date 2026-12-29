import { gameStorage } from '@shared/storage'
import '@shared/theme'
import './style.css'

export function start(
  game: { id: string; name: string },
  render: (target: HTMLButtonElement) => void,
) {
  document.title = game.name
  document.querySelector('h1')!.textContent = game.name
  const target = document.querySelector<HTMLButtonElement>('#target')!
  const score = document.querySelector('strong')!
  const storage = gameStorage(game.id)
  let points = storage.read('score', 0)
  function update(value: number) {
    points = value
    score.textContent = String(points)
    storage.write('score', points)
  }
  render(target)
  score.textContent = String(points)
  target.onclick = () => update(points + 1)
  document.querySelector<HTMLButtonElement>('#restart')!.onclick = () => update(0)
}
