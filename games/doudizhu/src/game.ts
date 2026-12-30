import { Landlords } from '../shared/rules'
export function practice(name: string, setting: number) {
  return new Landlords([{ id: 'local', name }], setting)
}
