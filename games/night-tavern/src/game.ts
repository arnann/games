import { Tavern } from '../shared/rules'
export function practice(name: string, setting: number, size: number) {
  return new Tavern([{ id: 'local', name }], setting, size)
}
