import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Navbar } from '../components/Navbar'
import {
  IconArrowRight,
  IconBook,
  IconCheck,
  IconChevronDown,
  IconD20,
  IconDownload,
  IconGrid,
  IconHeart,
  IconKey,
  IconLibrary,
  IconPlus,
  IconSheet,
  IconSync,
  IconUsers,
  Logo,
} from '../components/Icons'
import { BoardMock, CampaignMock, LibraryMock, SheetMock } from '../components/landing/Mocks'

type FeatureId = 'sheets' | 'campaigns' | 'library' | 'board'

const FEATURES: {
  id: FeatureId
  tab: string
  icon: typeof IconSheet
  title: string
  text: string
  bullets: string[]
}[] = [
    {
      id: 'sheets',
      tab: 'Fichas',
      icon: IconSheet,
      title: 'Fichas que seguem as regras do sistema',
      text: 'O formulário nasce das definições de atributo do sistema escolhido. Campos obrigatórios, faixas de valor e opções são validados antes de salvar, no navegador e no servidor.',
      bullets: [
        'D&D 5e e D&D 2024 disponíveis hoje',
        'Rolagem de atributos com d4 a d100 e presets (4d6 sem o menor, 3d6, 1d20)',
        'Retrato e token recortado para usar no tabuleiro',
      ],
    },
    {
      id: 'campaigns',
      tab: 'Campanhas',
      icon: IconUsers,
      title: 'Uma campanha, um código, todo mundo dentro',
      text: 'O Mestre cria a campanha, define o sistema e o limite de jogadores. Cada jogador entra com um código de 8 caracteres e traz a própria ficha.',
      bullets: [
        'Sessões com resumo e histórico',
        'Status ativa, em pausa, finalizada ou arquivada',
        'Inventário e diário por personagem, com autosave',
      ],
    },
    {
      id: 'library',
      tab: 'Biblioteca',
      icon: IconLibrary,
      title: 'Acervo da comunidade, importado para a sua mesa',
      text: 'Bibliotecas públicas de criaturas, itens, magias e mapas, com adaptações por sistema. Importe para a campanha e o conteúdo aparece no inventário dos personagens e no tabuleiro.',
      bullets: [
        'Busca por sistema, tags, curtidas e importações',
        'Avaliações de 1 a 5 estrelas com comentário',
        'Bibliotecas públicas, privadas ou não listadas',
      ],
    },
    {
      id: 'board',
      tab: 'Tabuleiro',
      icon: IconGrid,
      title: 'Tabuleiro sincronizado em tempo real',
      text: 'Mapas com grid quadrado ou hexagonal, tokens que todos veem se mover no mesmo instante, chat da mesa e rolagens registradas para todos verem.',
      bullets: ['Cenas por sessão', 'Tokens dos personagens entram sozinhos ao ingressar', 'Rolagens de d4 a d100 no chat da mesa'],
    },
  ]

const FAQ = [
  {
    q: 'O Scrollforge é gratuito?',
    a: 'Sim. Não há plano pago, limite de campanhas ou de fichas. O projeto nasceu como trabalho de conclusão de curso e continua aberto a quem quiser jogar.',
  },
  {
    q: 'Como consigo um código de convite?',
    a: 'Qualquer pessoa já cadastrada gera um código no formato INV-XXXXXX, válido por uma hora e sem limite de usos nesse prazo. Peça a quem já joga no Scrollforge.',
  },
  {
    q: 'Quais sistemas de RPG estão disponíveis?',
    a: 'Hoje, D&D 5e e D&D 2024, com definições de atributo, criaturas, itens e magias. Bibliotecas também podem ser genéricas, sem sistema fixo.',
  },
  {
    q: 'Preciso instalar alguma coisa?',
    a: 'Não. Tudo roda no navegador, inclusive o tabuleiro em tempo real. Funciona no celular pelo navegador, sem aplicativo.',
  },
  {
    q: 'Serve para mesa presencial?',
    a: 'Sim. Campanhas, fichas, inventário e diário funcionam sem o tabuleiro. O tabuleiro entra quando a mesa é remota ou quando vocês querem um mapa compartilhado na tela.',
  },
]

function FeaturePanel({ feature }: { feature: (typeof FEATURES)[number] }) {
  return (
    <>
      <div className="feature-copy">
        <h3>{feature.title}</h3>
        <p>{feature.text}</p>
        <ul className="feature-list">
          {feature.bullets.map((b) => (
            <li key={b}>
              <IconCheck />
              {b}
            </li>
          ))}
        </ul>
      </div>
      <div className="feature-demo">
        {feature.id === 'sheets' && <SheetMock />}
        {feature.id === 'campaigns' && <CampaignMock />}
        {feature.id === 'library' && <LibraryMock />}
        {feature.id === 'board' && <BoardMock />}
      </div>
    </>
  )
}

export function Landing() {
  const [active, setActive] = useState<FeatureId>('sheets')
  const [leaving, setLeaving] = useState<FeatureId | null>(null)
  const feature = FEATURES.find((f) => f.id === active)!
  const leavingFeature = leaving ? FEATURES.find((f) => f.id === leaving)! : null

  const switchTo = (id: FeatureId) => {
    if (id === active) return
    setLeaving(active)
    setActive(id)
  }

  useEffect(() => {
    if (!leaving) return
    const t = window.setTimeout(() => setLeaving(null), 420)
    return () => window.clearTimeout(t)
  }, [leaving])

  // Parallax de uma camada no padrão do hero (desligado com prefers-reduced-motion).
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (mq.matches) return
    const root = document.documentElement
    let raf = 0
    const update = () => {
      raf = 0
      root.style.setProperty('--hero-shift', String(Math.min(window.scrollY, 1200) * 0.18))
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (raf) cancelAnimationFrame(raf)
      root.style.removeProperty('--hero-shift')
    }
  }, [])

  const onTabKey = (e: React.KeyboardEvent, idx: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    e.preventDefault()
    const next = (idx + (e.key === 'ArrowRight' ? 1 : -1) + FEATURES.length) % FEATURES.length
    switchTo(FEATURES[next]!.id)
      ; (document.getElementById(`tab-${FEATURES[next]!.id}`) as HTMLButtonElement | null)?.focus()
  }

  return (
    <div className="landing">
      <Navbar transparent />

      {/* ── HERO ── */}
      <section className="hero" id="inicio">
        <div className="hero-bg" aria-hidden />
        <div className="hero-veil" aria-hidden />
        <div className="container hero-inner">
          <div className="hero-copy">
            <h1 className="hero-title">
              Sua mesa de RPG, <em>inteira</em>, em um lugar só.
            </h1>
            <p className="hero-lead">
              Campanhas, fichas por sistema, bibliotecas de conteúdo e tabuleiro em tempo real. Gratuito, para mestres e jogadores.
            </p>
            <div className="hero-actions">
              <Link to="/register" className="btn btn-primary btn-lg" id="cta-start">
                Criar conta grátis
                <IconArrowRight />
              </Link>
              <Link to="/login" className="btn btn-secondary btn-lg" id="cta-login">
                Entrar
              </Link>
              <span className="hero-note">
                <IconKey />
                Cadastro com código de convite
              </span>
            </div>
            <ul className="hero-pillars" aria-label="O que o Scrollforge oferece">
              <li>
                <IconUsers /> Campanhas
              </li>
              <li>
                <IconSheet /> Fichas
              </li>
              <li>
                <IconLibrary /> Biblioteca
              </li>
              <li>
                <IconGrid /> Tabuleiro
              </li>
            </ul>
          </div>

          <div className="hero-stage">
            <div className="hero-photo">
              <img
                src="/assets/photos/hero-dice.jpg"
                alt="Conjunto de dados poliédricos dourados sobre uma mesa escura"
                width={1600}
                height={2409}
                fetchPriority="high"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ── FLUXO ── */}
      <section className="flow" id="fluxo">
        <div className="container">
          <div className="section-head">
            <h2>Crie e reutilize o seu conteúdo.</h2>
            <p>
              Fomente a sua biblioteca com todo o tipo de conteúdo. Crie suas próprias criaturas, itens, magias e mapas, ou utilize os que estão disponíveis na comunidade.
            </p>
          </div>
          <ol className="flow-steps">
            <li className="flow-step">
              <div className="flow-step-icon">
                <IconPlus />
              </div>
              <h3>Crie</h3>
              <p>Monte criaturas, itens, magias e mapas com fichas adaptadas ao sistema da sua mesa.</p>
            </li>
            <li className="flow-step">
              <div className="flow-step-icon">
                <IconBook />
              </div>
              <h3>Organize</h3>
              <p>Agrupe tudo em bibliotecas por tema, sistema ou campanha, com tags para achar rápido.</p>
            </li>
            <li className="flow-step">
              <div className="flow-step-icon">
                <IconHeart />
              </div>
              <h3>Compartilhe</h3>
              <p>Publique no marketplace da comunidade e descubra bibliotecas de outros mestres.</p>
            </li>
            <li className="flow-step">
              <div className="flow-step-icon">
                <IconDownload />
              </div>
              <h3>Reutilize</h3>
              <p>Importe qualquer biblioteca para a campanha e o conteúdo já chega pronto para a mesa.</p>
            </li>
          </ol>
        </div>
      </section>

      {/* ── FUNCIONALIDADES ── */}
      <section className="features" id="funcionalidades">
        <div className="container">
          <div className="section-head">
            <h2>Criação de recursos de forma facilitada</h2>
          </div>

          <div className="tabs" role="tablist" aria-label="Funcionalidades">
            {FEATURES.map((f, idx) => (
              <button
                key={f.id}
                id={`tab-${f.id}`}
                className="tab"
                role="tab"
                aria-selected={active === f.id}
                aria-controls={`panel-${f.id}`}
                tabIndex={active === f.id ? 0 : -1}
                onClick={() => switchTo(f.id)}
                onKeyDown={(e) => onTabKey(e, idx)}
              >
                <f.icon />
                {f.tab}
              </button>
            ))}
          </div>

          <div className="feature-stage">
            {leavingFeature && (
              <div className="feature-panel leaving" key={`out-${leavingFeature.id}`} aria-hidden>
                <FeaturePanel feature={leavingFeature} />
              </div>
            )}
            <div
              className="feature-panel"
              key={feature.id}
              id={`panel-${feature.id}`}
              role="tabpanel"
              aria-labelledby={`tab-${feature.id}`}
            >
              <FeaturePanel feature={feature} />
            </div>
          </div>
        </div>
      </section>

      {/* ── TABULEIRO ── */}
      <section className="board-band" id="tabuleiro">
        <div className="container board-band-grid">
          <div>
            <div className="section-head">
              <h2>A mesa inteira vê o mesmo mapa, no mesmo segundo</h2>
              <p>
                O tabuleiro roda no navegador e sincroniza por WebSocket. Quando o Mestre move um token ou troca de cena,
                todos acompanham sem recarregar.
              </p>
            </div>
            <ul className="board-facts">
              <li>
                <strong>Grid quadrado ou hexagonal</strong>
                <span>Tamanho de célula definido por mapa</span>
              </li>
              <li>
                <strong>Tokens dos personagens</strong>
                <span>Entram sozinhos quando o jogador ingressa</span>
              </li>
              <li>
                <strong>Chat e rolagens</strong>
                <span>d4 a d100, registradas para toda a mesa</span>
              </li>
              <li>
                <strong>Cenas por sessão</strong>
                <span>Vários mapas, uma sessão</span>
              </li>
            </ul>
          </div>
          <BoardMock />
        </div>
      </section>

      {/* ── PARA QUEM ── */}
      <section className="audience" id="para-quem">
        <div className="container">
          <div className="section-head">
            <h2>Feito para os dois lados da mesa</h2>
            <p>O Mestre organiza; o jogador joga. Cada um vê só o que lhe cabe, na mesma campanha.</p>
          </div>
          <div className="audience-grid">
            <article className="audience-card">
              <h3>
                <IconD20 /> Mestre
              </h3>
              <p className="audience-lead">Monte a campanha e conduza a sessão.</p>
              <ul>
                <li>
                  <IconCheck /> Cria a campanha, escolhe o sistema e gera o código de convite
                </li>
                <li>
                  <IconCheck /> Importa bibliotecas e define os itens iniciais de cada jogador
                </li>
                <li>
                  <IconCheck /> Vê as fichas e o diário de cada personagem
                </li>
                <li>
                  <IconCheck /> Controla cenas, mapas e tokens no tabuleiro
                </li>
              </ul>
            </article>
            <article className="audience-card player">
              <h3>
                <IconBook /> Jogador
              </h3>
              <p className="audience-lead">Traga a sua ficha e jogue.</p>
              <ul>
                <li>
                  <IconCheck /> Entra na campanha com o código e vincula uma ficha
                </li>
                <li>
                  <IconCheck /> Recebe os itens iniciais e cuida do próprio inventário
                </li>
                <li>
                  <IconCheck /> Escreve no diário do personagem, com autosave
                </li>
                <li>
                  <IconCheck /> Move o próprio token e rola dados na mesa
                </li>
              </ul>
            </article>
          </div>
        </div>
      </section>

      {/* ── PERGUNTAS ── */}
      <section className="faq" id="perguntas">
        <div className="container faq-grid">
          <div className="section-head">
            <h2>Perguntas frequentes</h2>
            <p>Respostas curtas sobre acesso, sistemas e como o Scrollforge funciona hoje.</p>
          </div>
          <div className="faq-list">
            {FAQ.map((item, i) => (
              <details className="faq-item" key={item.q} open={i === 0}>
                <summary>
                  {item.q}
                  <IconChevronDown />
                </summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA FINAL ── */}
      <section className="cta-final" id="comecar">
        <div className="cta-final-bg" aria-hidden>
          <img src="/assets/photos/cta-d20.jpg" alt="" width={2000} height={1333} loading="lazy" />
        </div>
        <div className="container">
          <h2>Pronto para a próxima sessão?</h2>
          <p>Crie a conta com o código de quem já joga, monte a campanha e convide a mesa. Leva menos tempo que uma rolagem de iniciativa.</p>
          <div className="hero-actions">
            <Link to="/register" className="btn btn-primary btn-lg" id="cta-register-final">
              Criar conta grátis
              <IconArrowRight />
            </Link>
            <Link to="/login" className="btn btn-secondary btn-lg">
              Já tenho conta
            </Link>
          </div>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer className="footer" id="footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <div className="footer-brand">
                <Logo size={28} /> Scrollforge
              </div>
              <p className="footer-brand-text">
                Plataforma gratuita para campanhas de RPG de mesa. Projeto acadêmico de conclusão de curso, em
                desenvolvimento aberto.
              </p>
            </div>
            <div>
              <h4>Produto</h4>
              <ul>
                <li>
                  <a href="#funcionalidades">Funcionalidades</a>
                </li>
                <li>
                  <a href="#tabuleiro">Tabuleiro</a>
                </li>
                <li>
                  <a href="#para-quem">Para quem</a>
                </li>
                <li>
                  <a href="#perguntas">Perguntas</a>
                </li>
              </ul>
            </div>
            <div>
              <h4>Conta</h4>
              <ul>
                <li>
                  <Link to="/register">Criar conta</Link>
                </li>
                <li>
                  <Link to="/login">Entrar</Link>
                </li>
              </ul>
            </div>
          </div>
          <div className="footer-bottom">
            <span>© {new Date().getFullYear()} Scrollforge</span>
            <span>
              Fotos:{' '}
              <a href="https://unsplash.com/photos/UM6vbyYfyJ0" target="_blank" rel="noreferrer">
                S L
              </a>{' '}
              e{' '}
              <a href="https://unsplash.com/photos/7-vPKU5Kqqs" target="_blank" rel="noreferrer">
                Timothy Dykes
              </a>{' '}
              via Unsplash
            </span>
            <span className="footer-sync">
              <IconSync size={14} style={{ verticalAlign: '-2px', marginRight: 4 }} />
              Tabuleiro em tempo real via Socket.IO
            </span>
          </div>
        </div>
      </footer>
    </div>
  )
}
