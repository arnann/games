import { Village } from '../shared/rules'
export function practice(name: string, setting: number) {
  return new Village([{ id: 'local', name }], setting)
}
