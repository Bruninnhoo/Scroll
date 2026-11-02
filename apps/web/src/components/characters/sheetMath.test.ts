import { abilityMod, proficiencyByLevel, signed, toInt } from './sheetMath'

describe('contas da ficha', () => {
  it('modificador e proficiência seguem a tabela de D&D', () => {
    expect([1, 8, 9, 10, 11, 14, 15, 20].map(abilityMod)).toEqual([-5, -1, -1, 0, 0, 2, 2, 5])
    expect([1, 4, 5, 8, 9, 13, 17, 20].map(proficiencyByLevel)).toEqual([2, 2, 3, 3, 4, 5, 6, 6])
    expect([signed(2), signed(0), signed(-1)]).toEqual(['+2', '+0', '−1'])
    expect([toInt('14'), toInt(9), toInt(''), toInt(null), toInt('abc')]).toEqual([14, 9, null, null, null])
  })
})
