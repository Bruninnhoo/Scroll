import { METHODS, rollOne } from './AbilityTray'

describe('bandeja de atributos', () => {
  it('4d6 − menor descarta o menor dado e soma os outros três; 3d6 soma tudo', () => {
    for (let i = 0; i < 200; i++) {
      const r = rollOne(METHODS[0])
      expect(r.dice).toHaveLength(4)
      expect(r.dice[r.dropped]).toBe(Math.min(...r.dice))
      expect(r.total).toBe(r.dice.reduce((s, d) => s + d, 0) - r.dice[r.dropped]!)
      expect(r.total).toBeGreaterThanOrEqual(3)
      expect(r.total).toBeLessThanOrEqual(18)

      const p = rollOne(METHODS[1]!)
      expect(p.dropped).toBe(-1)
      expect(p.total).toBe(p.dice.reduce((s, d) => s + d, 0))
      expect(p.used).toBe(false)
    }
  })
})
