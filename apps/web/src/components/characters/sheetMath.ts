// ponytail: regras de D&D 5e/2024 (os dois sistemas do seed). Um sistema com outra conta
// de modificador precisaria declará-la na definição do atributo.

/** Modificador de atributo: floor((valor - 10) / 2). */
export const abilityMod = (score: number) => Math.floor((score - 10) / 2)

/** Bônus de proficiência pelo nível: +2 no 1, +1 a cada 4 níveis. */
export const proficiencyByLevel = (level: number) => 2 + Math.floor((Math.max(1, level) - 1) / 4)

/** "+2", "−1" (sinal de menos tipográfico), "+0". */
export const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`)

export const toInt = (v: unknown) => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN
  return Number.isFinite(n) ? Math.trunc(n) : null
}
