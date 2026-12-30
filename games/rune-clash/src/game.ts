import { Clash } from '../shared/rules'
export function practice(name: string, setting: number) {
  return new Clash(
    [
      { id: 'local', name },
      { id: 'cpu', name: '星术师' },
    ],
    setting,
  )
}
