import { Link } from 'react-router-dom'
import { Navbar } from '../components/Navbar'
import { IconArrowRight, IconChevronDown, IconD20, IconGrid, IconLibrary, IconSheet, IconSword, IconUsers, Logo } from '../components/Icons'
import { BoardMock, CampaignMock, LibraryMock, SheetMock } from '../components/landing/Mocks'

const FRAMES = [
  {
    title: 'Fichas que seguem as regras',
    text: 'O formulário nasce das definições do sistema: campos obrigatórios, faixas de valor e opções são validados antes de salvar.',
    mock: <SheetMock compact />,
  },
  {
    title: 'Uma campanha, um código',
    text: 'O Mestre define sistema e limite de jogadores. Cada jogador entra com um código de 8 caracteres e traz a própria ficha.',
    mock: <CampaignMock />,
  },
  {
    title: 'Acervo da comunidade',
    text: 'Bibliotecas públicas de criaturas, itens, magias e mapas, com adaptações por sistema, importadas direto para a campanha.',
    mock: <LibraryMock />,
  },
]

const DETAILS = [
  { title: 'Inventário e diário', text: 'Itens iniciais automáticos, equipar e notas por personagem com autosave.' },
  { title: 'Sessões com histórico', text: 'Agende a próxima, registre o resumo e consulte o que aconteceu na mesa.' },
  { title: 'Cenas e grades', text: 'Vários mapas por sessão, com grade quadrada ou hexagonal definida por mapa.' },
  { title: 'Rolagens na mesa', text: 'De d4 a d100 no chat, registradas para todo mundo ver o resultado.' },
]

const FOUNDATION = [
  { title: 'D&D 5e e D&D 2024', text: 'Atributos, criaturas, itens e magias definidos por sistema. Bibliotecas também podem ser genéricas.' },
  { title: 'Tempo real', text: 'Quando o Mestre move um token ou troca de cena, a mesa inteira acompanha sem recarregar.' },
  { title: 'Só o navegador', text: 'Nada para instalar. Funciona também no celular, pelo navegador, para mesas remotas ou presenciais.' },
]

const AUDIENCES = [
  {
    role: 'Mestre',
    icon: <IconD20 />,
    lead: 'Monte a campanha e conduza a sessão.',
    items: [
      'Cria a campanha, escolhe o sistema e gera o código de convite',
      'Importa bibliotecas e define os itens iniciais de cada jogador',
      'Vê as fichas e o diário de cada personagem',
      'Controla cenas, mapas e tokens no tabuleiro',
    ],
  },
  {
    role: 'Jogador',
    icon: <IconSheet />,
    lead: 'Traga a sua ficha e jogue.',
    items: [
      'Entra na campanha com o código e vincula uma ficha',
      'Recebe os itens iniciais e cuida do próprio inventário',
      'Escreve no diário do personagem, com autosave',
      'Move o próprio token e rola dados na mesa',
    ],
  },
]

const STEPS = [
  { icon: <IconLibrary />, title: 'Biblioteca', text: 'Ache criaturas, itens, magias ou mapas da comunidade, ou crie os seus com fichas do sistema.' },
  { icon: <IconUsers />, title: 'Campanha', text: 'Importe: o conteúdo vai para o Bestiário, o Arsenal, o Grimório e os Mapas dela.' },
  { icon: <IconSword />, title: 'Personagem', text: 'Itens marcados como iniciais chegam sozinhos ao inventário de quem entra na mesa.' },
  { icon: <IconGrid />, title: 'Tabuleiro', text: 'Mapas e tokens entram na cena da sessão, e todos veem cada movimento no mesmo instante.' },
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

export function Landing() {
  return (
    <div className="landing">
      <Navbar transparent />

      <main>
        {/* ── TOPO ── */}
        <section className="lp-hero" id="inicio">
          <div className="lp-wordmark" aria-hidden>
            Scrollforge
          </div>
          <div className="container lp-hero-copy">
            <h1>
              Do bestiário ao tabuleiro,{' '}
              <br />
              sem trocar de aba
            </h1>
            <p>
              Monte a campanha, traga as fichas e importe criaturas, itens e mapas. Depois,{' '}
              <strong>jogue no tabuleiro que a mesa inteira vê junto</strong>.
            </p>
            <div className="lp-actions">
              <Link to="/register" className="btn btn-primary btn-lg" id="cta-start">
                Criar conta
              </Link>
              <Link to="/login" className="btn btn-secondary btn-lg" id="cta-login">
                Entrar
              </Link>
            </div>
            <p className="lp-note">
              Gratuito, por convite: <code>INV-XXXXXX</code>
            </p>
          </div>
          <div className="container" id="tabuleiro">
            <BoardMock />
          </div>
        </section>

        {/* ── FUNCIONALIDADES ── */}
        <section className="lp-section" id="funcionalidades">
          <div className="container">
            <h2 className="lp-title">
              Tudo que a mesa precisa,{' '}
              <br />
              num lugar só
            </h2>
            <div className="lp-frames">
              {FRAMES.map((f) => (
                <article key={f.title}>
                  <div className="lp-frame">{f.mock}</div>
                  <h3>{f.title}</h3>
                  <p>{f.text}</p>
                </article>
              ))}
              {DETAILS.map((d) => (
                <article key={d.title}>
                  <h3>{d.title}</h3>
                  <p>{d.text}</p>
                </article>
              ))}
              <Link to="/register" className="lp-signal">
                <span>
                  Sem plano pago, sem limite de campanhas ou de fichas.{' '}
                  <br />
                  <strong>
                    Criar conta <IconArrowRight />
                  </strong>
                </span>
              </Link>
            </div>
          </div>
        </section>

        {/* ── BASE ── */}
        <section className="lp-section">
          <div className="container">
            <h2 className="lp-title">
              Feito para jogar,{' '}
              <br />
              sem instalar nada
            </h2>
            <div className="lp-cells lp-cells--3">
              {FOUNDATION.map((f) => (
                <article key={f.title}>
                  <h3>{f.title}</h3>
                  <p>{f.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ── PARA QUEM ── */}
        <section className="lp-section" id="para-quem">
          <div className="container">
            <div className="lp-split">
              <h2 className="lp-title">
                Os dois lados{' '}
                <br />
                da mesa
              </h2>
              <div className="lp-photos">
                <img src="/assets/photos/hero-dice.jpg" alt="Dados poliédricos dourados sobre uma mesa escura" width={1600} height={2409} loading="lazy" />
                <img src="/assets/photos/cta-d20.jpg" alt="Close de um d20 de metal" width={2000} height={1333} loading="lazy" />
              </div>
            </div>
            <div className="lp-cells lp-cells--2">
              {AUDIENCES.map((a) => (
                <article key={a.role}>
                  <h3 className="lp-role">
                    {a.icon} {a.role}
                  </h3>
                  <p>{a.lead}</p>
                  <ul>
                    {a.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ── FLUXO ── */}
        <section className="lp-section" id="fluxo">
          <div className="container">
            <h2 className="lp-title">
              Do acervo à mesa,{' '}
              <br />
              sem copiar e colar
            </h2>
            <ol className="lp-cells lp-cells--4">
              {STEPS.map((s) => (
                <li key={s.title}>
                  <span className="lp-step-icon">{s.icon}</span>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── PERGUNTAS ── */}
        <section className="lp-section" id="perguntas">
          <div className="container lp-faq">
            <h2 className="lp-title">Perguntas</h2>
            <div>
              {FAQ.map((item) => (
                <details key={item.q}>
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

        {/* ── CHAMADA FINAL ── */}
        <section className="lp-final" id="comecar">
          <h2 className="lp-title">Pronto para a próxima sessão?</h2>
          <div className="lp-actions">
            <Link to="/register" className="btn btn-primary btn-lg" id="cta-register-final">
              Criar conta
            </Link>
            <Link to="/login" className="btn btn-secondary btn-lg">
              Já tenho conta
            </Link>
          </div>
        </section>
      </main>

      <footer className="lp-footer" id="footer">
        <div className="container">
          <div className="lp-footer-brand">
            <Logo size={24} /> Scrollforge
            <span>Projeto de conclusão de curso.</span>
          </div>
          <nav aria-label="Rodapé">
            <a href="#funcionalidades">Funcionalidades</a>
            <a href="#para-quem">Para quem</a>
            <a href="#perguntas">Perguntas</a>
            <Link to="/register">Criar conta</Link>
            <Link to="/login">Entrar</Link>
          </nav>
          <p>
            © {new Date().getFullYear()} Scrollforge · Fotos:{' '}
            <a href="https://unsplash.com/photos/UM6vbyYfyJ0" target="_blank" rel="noreferrer">
              S L
            </a>{' '}
            e{' '}
            <a href="https://unsplash.com/photos/7-vPKU5Kqqs" target="_blank" rel="noreferrer">
              Timothy Dykes
            </a>{' '}
            via Unsplash
          </p>
        </div>
      </footer>
    </div>
  )
}
