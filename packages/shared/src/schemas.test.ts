import { expect, test } from 'vitest'
import { DiceNotation, Grid } from './schemas.js'
import { ChatSend } from './socket-events.js'

test('notação de dados aceita só os dados do doc 02', () => {
  expect(DiceNotation.safeParse('1d20').success).toBe(true)
  expect(DiceNotation.safeParse('2d6+3').success).toBe(true)
  expect(DiceNotation.safeParse('1d7').success).toBe(false)
  expect(DiceNotation.safeParse('1d20 OR 1=1').success).toBe(false)
})

test('grid rejeita cellSize fora da faixa do board', () => {
  expect(Grid.safeParse({ type: 'square', cellSizePx: 70, visible: true }).success).toBe(true)
  expect(Grid.safeParse({ type: 'square', cellSizePx: 500, visible: true }).success).toBe(false)
})

test('chat:send de rolagem ignora total vindo do cliente (C16)', () => {
  expect(ChatSend.parse({ type: 'roll', notation: '1d20', total: 20 })).toEqual({
    type: 'roll',
    notation: '1d20',
  })
})
