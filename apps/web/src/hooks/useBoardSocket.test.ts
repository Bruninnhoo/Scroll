import { EMPTY_BOARD_STATE, type BoardAck, type BoardState, type Token } from '@scrollforge/shared'
import { addToken, pushWithRebase, receive, view, type Snapshot } from './useBoardSocket'

const tok = (id: string, x = 0): Token => ({ id, type: 'creature', name: id, x, y: 0, sizeCells: 1 })
const withTokens = (...tokens: Token[]): BoardState => ({ ...EMPTY_BOARD_STATE, tokens })

describe('eventos do tabuleiro', () => {
  it('snapshot mais velho não sobrescreve; incrementais são idempotentes e só avançam a versão', () => {
    let snap: Snapshot = { state: withTokens(tok('a')), version: 5 }
    expect(receive(snap, { type: 'init', state: EMPTY_BOARD_STATE, version: 4 })).toBe(snap)
    snap = receive(snap, { type: 'added', token: tok('b'), version: 6 })
    snap = receive(snap, { type: 'added', token: tok('b'), version: 6 }) // eco repetido
    expect(snap.state.tokens.map((t) => t.id)).toEqual(['a', 'b'])
    snap = receive(snap, { type: 'moved', tokenId: 'a', x: 3, y: 0, version: 4 }) // atrasado
    expect(snap.version).toBe(6)
    expect(receive(snap, { type: 'removed', tokenId: 'a', version: 7 }).state.tokens.map((t) => t.id)).toEqual(['b'])
  })

  it('view: movimento sem ack e alterações otimistas por cima do confirmado', () => {
    const snap: Snapshot = { state: withTokens(tok('a')), version: 1 }
    const state = view(snap, new Map([['a', { x: 4, y: 0 }]]), [addToken(tok('b'))])
    expect(state.tokens).toEqual([tok('a', 4), tok('b')])
  })
})

describe('pushWithRebase', () => {
  const conflict = (state: BoardState, version: number): BoardAck => ({
    ok: false,
    error: 'conflito',
    code: 'version_conflict',
    state,
    version,
  })

  it('em conflito adota o estado do ack e reaplica a mesma função', async () => {
    let snap: Snapshot = { state: withTokens(tok('a')), version: 5 }
    const sent: { state: BoardState; baseVersion: number }[] = []
    const res = await pushWithRebase(
      addToken(tok('b')),
      () => snap,
      async (state, baseVersion) => {
        sent.push({ state, baseVersion })
        // um jogador moveu `a` antes do primeiro push chegar
        return sent.length === 1 ? conflict(withTokens(tok('a', 3)), 6) : { ok: true, version: 7 }
      },
      (s) => (snap = s),
    )
    expect(res.ok).toBe(true)
    expect(sent[1]).toEqual({ state: withTokens(tok('a', 3), tok('b')), baseVersion: 6 })
  })

  it('desiste após 3 tentativas; outros erros não são repetidos', async () => {
    let calls = 0
    const snap: Snapshot = { state: EMPTY_BOARD_STATE, version: 1 }
    const res = await pushWithRebase(
      (s) => s,
      () => snap,
      async () => (calls++, conflict(EMPTY_BOARD_STATE, 1 + calls)),
      () => {},
    )
    expect(res.ok).toBe(false)
    expect(calls).toBe(3)

    calls = 0
    await pushWithRebase((s) => s, () => snap, async () => (calls++, { ok: false, error: 'proibido', code: 'forbidden' }), () => {})
    expect(calls).toBe(1)
  })
})
