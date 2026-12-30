import { Tavern } from '../shared/rules'
export function practice(name: string, setting: number) {
  return new Tavern([{ id: 'local', name }], setting)
}
