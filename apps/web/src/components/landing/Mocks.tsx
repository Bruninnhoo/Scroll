import { IconCheck, IconChat, IconDownload, IconGrid, IconHeart, IconInitiative, IconJoin, IconMap, IconShield, IconStar, IconUsers } from '../Icons'

/**
 * Demonstrações do produto com dados sintéticos.
 * Cada bloco leva `data-plate` para ser trocado por screenshots reais depois.
 */

function Badge() {
  return <span className="mock-badge">Dados de exemplo</span>
}

const ATTRS = [
  ['FOR', 16, '+3'],
  ['DES', 10, '+0'],
  ['CON', 14, '+2'],
  ['INT', 8, '−1'],
  ['SAB', 12, '+1'],
  ['CAR', 18, '+4'],
] as const

export function SheetMock({ compact = false }: { compact?: boolean }) {
  return (
    <div className="mock" data-plate="sheet" aria-label="Exemplo de ficha de personagem">
      <div className="mock-head">
        <div className="mock-avatar">EV</div>
        <div className="mock-title">
          <strong>Elara Vendrell</strong>
          <span>Paladina · Nível 5</span>
        </div>
        <Badge />
        {!compact && <span className="mock-chip">D&amp;D 5e</span>}
      </div>
      <div className="mock-body">
        <div className="mock-combat">
          <span><IconHeart /> <strong>44</strong> PV</span>
          <span><IconShield /> <strong>18</strong> CA</span>
          <span><IconInitiative /> <strong>+0</strong> Iniciativa</span>
        </div>
        <div>
          {!compact && <div className="mock-label">Atributos</div>}
          <div className="mock-attrs">
            {ATTRS.map(([k, v, mod]) => (
              <div className="mock-attr" key={k}>
                <span>{k}</span>
                <strong>{mod}</strong>
                <em>{v}</em>
              </div>
            ))}
          </div>
        </div>
        <div className="mock-foot">
          <IconCheck />
          Atributos validados pelo sistema
        </div>
      </div>
    </div>
  )
}

export function CampaignMock() {
  return (
    <div className="mock" data-plate="campaign" aria-label="Exemplo de campanha">
      <div className="mock-cover" />
      <div className="mock-head">
        <div className="mock-title">
          <strong>A Maldição de Vel Arden</strong>
          <span>D&amp;D 2024 · Mestre: Rafael</span>
        </div>
        <Badge />
        <span className="mock-chip success">Ativa</span>
      </div>
      <div className="mock-body">
        <div className="mock-row">
          <div className="mock-label" style={{ marginBottom: 0 }}>
            Jogadores
          </div>
          <div className="mock-facepile">
            <span>LM</span>
            <span>JP</span>
            <span>AN</span>
            <span className="more">+1</span>
          </div>
          <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>4 de 6 vagas</span>
          <div className="mock-code" style={{ marginLeft: 'auto' }}>
            K7Q2····
            <button type="button" tabIndex={-1} aria-hidden>
              <IconJoin />
            </button>
          </div>
        </div>
        <div>
          <div className="mock-label">Sessões</div>
          <ul className="mock-list">
            <li>
              <strong>Sessão 7 · O poço sem fundo</strong>
              <span>sáb, 20h</span>
            </li>
            <li>
              <strong>Sessão 6 · A estalagem queimada</strong>
              <span>concluída</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  )
}

export function LibraryMock() {
  return (
    <div className="mock" data-plate="library" aria-label="Exemplo de biblioteca">
      <div className="mock-head">
        <div className="mock-title">
          <strong>Descobrir bibliotecas</strong>
          <span>criaturas, itens, magias e mapas</span>
        </div>
        <Badge />
      </div>
      <div className="mock-body">
        <div className="mock-filters">
          <span className="on">Todas</span>
          <span>D&amp;D 5e</span>
          <span>D&amp;D 2024</span>
          <span>Mapas</span>
          <span>Mais curtidas</span>
        </div>
        <div className="mock-cards">
          <div className="mock-card">
            <div className="mock-card-art" />
            <div className="mock-card-body">
              <strong>Bestiário das Terras Baixas</strong>
              <small>24 criaturas · D&amp;D 5e</small>
              <div className="mock-stats">
                <span>
                  <IconHeart /> 132
                </span>
                <span>
                  <IconDownload /> 58
                </span>
                <span>
                  <IconStar /> 4,8
                </span>
              </div>
            </div>
          </div>
          <div className="mock-card">
            <div className="mock-card-art b" />
            <div className="mock-card-body">
              <strong>Arsenal do Ferreiro</strong>
              <small>41 itens · Genérica</small>
              <div className="mock-stats">
                <span>
                  <IconHeart /> 87
                </span>
                <span>
                  <IconDownload /> 40
                </span>
                <span>
                  <IconStar /> 4,6
                </span>
              </div>
            </div>
          </div>
          <div className="mock-card">
            <div className="mock-card-art c" />
            <div className="mock-card-body">
              <strong>Mapas de Masmorra</strong>
              <small>12 mapas · hex e quadrado</small>
              <div className="mock-stats">
                <span>
                  <IconHeart /> 64
                </span>
                <span>
                  <IconDownload /> 33
                </span>
                <span>
                  <IconStar /> 4,9
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

const TOKENS = [
  { id: 'EV', x: 22, y: 38, bg: '#465865', selected: true },
  { id: 'LM', x: 34, y: 56, bg: '#6a4636' },
  { id: 'JP', x: 14, y: 62, bg: '#46604f' },
  { id: 'G', x: 62, y: 28, bg: '#6e3a35' },
  { id: 'G', x: 70, y: 48, bg: '#6e3a35' },
]

export function BoardMock() {
  return (
    <div className="mock board-mock" data-plate="board" aria-label="Exemplo do tabuleiro em tempo real">
      <Badge />
      <div className="board-mock-canvas">
        {TOKENS.map((t, i) => (
          <div
            key={i}
            className={`board-token ${t.selected ? 'selected' : ''}`}
            style={{ left: `${t.x}%`, top: `${t.y}%`, background: t.bg }}
          >
            {t.id}
          </div>
        ))}
        <div className="board-toolbar">
          <span className="on">
            <IconGrid />
          </span>
          <span>
            <IconMap />
          </span>
          <span>
            <IconUsers />
          </span>
          <span>
            <IconChat />
          </span>
        </div>
      </div>
      <div className="board-side">
        <div className="board-side-head">
          <span className="on">Mesa</span>
          <span>Cenas</span>
          <span>Tokens</span>
        </div>
        <ul className="board-chat">
          <li>
            <b>Mestre:</b> a porta range e o corredor afunda na escuridão.
          </li>
          <li>
            <b>Elara:</b> seguro a espada e avanço.
          </li>
          <li className="roll">
            <span>
              <b>Elara</b> · 1d20 + 4
            </span>
            <strong>23</strong>
          </li>
          <li>
            <b>Mestre:</b> acerto. Role o dano.
          </li>
        </ul>
        <div className="board-dice">
          <span>d4</span>
          <span>d6</span>
          <span>d8</span>
          <span>d12</span>
          <span className="on">d20</span>
        </div>
      </div>
    </div>
  )
}
