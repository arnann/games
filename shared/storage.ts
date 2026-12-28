/** 按游戏隔离 JSON 存档。浏览器禁用存储时仍可继续游戏。 */
export function gameStorage(id: string) {
  const prefix = `games:${id}:`
  return {
    read<T>(key: string, fallback: T): T {
      try {
        const value = localStorage.getItem(prefix + key)
        return value === null ? fallback : JSON.parse(value)
      } catch {
        return fallback
      }
    },
    write(key: string, value: unknown) {
      try {
        localStorage.setItem(prefix + key, JSON.stringify(value))
        return true
      } catch {
        return false
      }
    },
  }
}
