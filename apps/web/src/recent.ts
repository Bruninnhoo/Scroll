// Acessos recentes por navegador (sem endpoint): o dashboard usa para ordenar
// campanhas e fichas por "último acesso", caindo para updatedAt quando não há registro.
const KEY = 'sf:recent'
const MAX = 20

export type RecentKind = 'campaign' | 'template'
type Entry = { kind: RecentKind; id: string; at: number }

export function readRecent(): Entry[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]')
  } catch {
    return []
  }
}

export function markRecent(kind: RecentKind, id: string) {
  if (!id) return
  try {
    const rest = readRecent().filter((e) => !(e.kind === kind && e.id === id))
    localStorage.setItem(KEY, JSON.stringify([{ kind, id, at: Date.now() }, ...rest].slice(0, MAX)))
  } catch {
    /* storage indisponível: o dashboard ordena por updatedAt */
  }
}

/** Timestamp do último acesso (ms) por id, para um tipo. */
export function recentIndex(kind: RecentKind): Record<string, number> {
  return Object.fromEntries(readRecent().filter((e) => e.kind === kind).map((e) => [e.id, e.at]))
}
