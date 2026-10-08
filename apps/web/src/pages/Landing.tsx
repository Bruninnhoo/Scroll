import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RuneCanvas } from '../components/RuneCanvas';
import { Navbar } from '../components/Navbar';

const MAIN_FEATURES = [
  {
    id: 'campaigns',
    tag: 'Gestão Total',
    title: 'O Grimório do Mestre',
    navLabel: 'Grimório',
    description: 'Centralize suas campanhas: convide jogadores por código, organize sessões e importe criaturas, itens, magias e mapas da biblioteca para a sua mesa.',
    features: ['Convite de Jogadores por Código', 'Sessões com Resumo e Histórico', 'Conteúdo Importado da Biblioteca'],
    rune: 'ᛚ'
  },
  {
    id: 'characters',
    tag: 'Criação Ilimitada',
    title: 'A Forja de Heróis',
    navLabel: 'Forja',
    description: 'Fichas de personagem dirigidas pelo sistema de RPG escolhido, com atributos validados, token personalizado e inventário e diário por campanha.',
    features: ['Atributos Validados pelo Sistema', 'Inventário e Diário por Campanha', 'Token com Recorte Personalizado'],
    rune: 'ᛟ'
  },
  {
    id: 'vtt',
    tag: 'Imersão Absoluta',
    title: 'O Tabuleiro Arcano',
    navLabel: 'Tabuleiro',
    description: 'Sessões online com tabuleiro em tempo real: mapas com grid, tokens sincronizados entre todos os jogadores e rolagens de dados que ninguém consegue forjar.',
    features: ['Tokens Sincronizados em Tempo Real', 'Mapas com Grid Quadrado ou Hexagonal', 'Chat e Rolagens de Dados da Mesa'],
    rune: 'ᚱ'
  }
];

export function Landing() {
  const [activeSlide, setActiveSlide] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);

  const nextSlide = () => {
    if (isTransitioning) return;
    setIsTransitioning(true);
    setTimeout(() => {
      setActiveSlide((prev) => (prev + 1) % MAIN_FEATURES.length);
      setIsTransitioning(false);
    }, 500);
  };

  const setSlide = (index: number) => {
    if (isTransitioning || index === activeSlide) return;
    setIsTransitioning(true);
    setTimeout(() => {
      setActiveSlide(index);
      setIsTransitioning(false);
    }, 500);
  };

  // Observer para a animação de entrada ao rolar
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
          }
        });
      },
      { threshold: 0.1 }
    );

    const revealElements = document.querySelectorAll('.reveal-on-scroll');
    revealElements.forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, []);

  // Auto-play do carrossel
  useEffect(() => {
    const timer = setInterval(nextSlide, 8000);
    return () => clearInterval(timer);
  }, [activeSlide, isTransitioning]);

  const feature = MAIN_FEATURES[activeSlide]!;
  return (
    <div className="landing-page">
      <Navbar transparent />

      {/* ── HERO ── */}
      <section className="hero" id="home">
        <div className="hero-bg" />
        <div className="hero-overlay" />
        <RuneCanvas />

        <div className="hero-container">
          <div className="hero-content-left">
            <p className="hero-eyebrow">A Forja das Lendas</p>

            <h1 className="hero-title" id="main-title" data-text="Scrollforge">Scrollforge</h1>

            <div className="hero-divider">
              <div className="divider-line"></div>
              <div className="divider-diamond"></div>
              <div className="divider-line"></div>
            </div>

            <p className="hero-tagline">Onde as Histórias São Forjadas em Lendas</p>
            <p className="hero-description">
              A plataforma definitiva para mestres e jogadores de RPG de mesa.
              Gerencie campanhas, personagens e aventuras épicas — tudo em um grimório digital.
            </p>

            <div className="hero-actions">
              <Link to="/register" className="btn btn-primary btn-lg" id="cta-start">
                Começar Aventura
              </Link>
              <Link to="/login" className="btn btn-secondary btn-lg" id="cta-login">
                Entrar no Portal
              </Link>
            </div>

            <div className="hero-audience">
              <span>Mestres de Jogo</span>
              <span className="audience-bullet">✦</span>
              <span>Aventureiros</span>
              <span className="audience-bullet">✦</span>
              <span>Criadores de Histórias</span>
            </div>
          </div>

          <div className="hero-visual-right">
            <div className="ui-mockup-card">
              <div className="mockup-header">
                <div className="mockup-avatar"></div>
                <div className="mockup-title">
                  <h3>Elara da Névoa</h3>
                  <span>Paladino Astral</span>
                </div>
                <span className="mockup-level-badge">Nível 15</span>
              </div>

              <div className="mockup-stats">
                <div className="stat-bar hp">
                  <span className="stat-label">HP</span>
                  <div className="bar-track"><div className="bar-fill" style={{ width: '85%' }}></div></div>
                  <span className="stat-value">102/120</span>
                </div>
                <div className="stat-bar mana">
                  <span className="stat-label">MP</span>
                  <div className="bar-track"><div className="bar-fill" style={{ width: '45%' }}></div></div>
                  <span className="stat-value">36/80</span>
                </div>
                <div className="stat-bar xp">
                  <span className="stat-label">XP</span>
                  <div className="bar-track"><div className="bar-fill" style={{ width: '68%' }}></div></div>
                  <span className="stat-value">6800/10k</span>
                </div>
              </div>

              <div className="mockup-attributes">
                <div className="attr-box"><span>FOR</span><strong>18</strong><em>+4</em></div>
                <div className="attr-box"><span>DES</span><strong>14</strong><em>+2</em></div>
                <div className="attr-box"><span>SAB</span><strong>16</strong><em>+3</em></div>
                <div className="attr-box"><span>CAR</span><strong>20</strong><em>+5</em></div>
              </div>

              {/* Badge ancorado ao card */}
              <div className="ui-mockup-badge">
                <span className="rune">ᛉ</span> Nat 20
              </div>
            </div>
          </div>
        </div>

        <div className="hero-scroll-hint">
          <span>Descubra</span>
          <div className="scroll-arrow" />
        </div>
      </section>

      <section className="features-carousel" id="features">
        <div className="features-frame">
          <div className="frame-corner top-left"></div>
          <div className="frame-corner top-right"></div>
          <div className="frame-corner bottom-left"></div>
          <div className="frame-corner bottom-right"></div>

          <div className="container-features reveal-on-scroll">
            <div className="features-header">
              <span className="section-eyebrow">Domine o Jogo</span>
              <h2 className="section-title">Uma Experiência Definitiva</h2>
            </div>

            <div className="carousel-wrapper">
              {/* Navegação Rúnica */}
              <div className="carousel-nav">
                {MAIN_FEATURES.map((f, idx) => (
                  <button
                    key={f.id}
                    className={`nav-rune ${activeSlide === idx ? 'active' : ''}`}
                    onClick={() => setSlide(idx)}
                  >
                    <span className="rune-char">{f.rune}</span>
                  <span className="nav-label">{f.navLabel}</span>
                  </button>
                ))}
              </div>

              <div className={`carousel-slide ${isTransitioning ? 'exit' : 'enter'}`}>
                <div className="showcase-item">
                  <div className="showcase-content">
                    <span className="showcase-tag">{feature.tag}</span>
                    <h3 className="showcase-title">
                      <span className="showcase-rune">{feature.rune}</span>
                      {feature.title}
                    </h3>
                    <p className="showcase-description">{feature.description}</p>
                    <ul className="showcase-features-list">
                      {feature.features.map((item, idx) => (
                        <li key={idx}>
                          <span className="check-icon">✦</span>
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="showcase-visual">
                    <div className="visual-mockup-frame">
                      <div className="mockup-placeholder">
                        <span className="rune-large">{feature.rune}</span>
                        <div className="mockup-glow"></div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="cta-section" id="cta">
        {/* Decorações de fundo */}
        <div className="cta-bg-rune cta-rune-left">ᚠ</div>
        <div className="cta-bg-rune cta-rune-right">ᚢ</div>

        <div className="container">
          {/* Badge topo */}
          <div className="cta-badge">
            <span className="cta-badge-dot"></span>
            Acesso Gratuito — Sempre
          </div>

          {/* Título principal */}
          <h2 className="cta-title">
            Pronto para Forjar<br />
            <span className="cta-title-highlight">sua Lenda?</span>
          </h2>

          <p className="cta-body">
            Junte-se a mestres e aventureiros que já estão criando histórias épicas.
            Sem cartão de crédito. Sem limite de campanhas.
          </p>

          {/* Social proof */}
          <div className="cta-stats">
            <div className="cta-stat">
              <span className="cta-stat-rune">ᛚ</span>
              <strong className="cta-stat-num">∞</strong>
              <span className="cta-stat-label">Campanhas</span>
            </div>
            <div className="cta-stat-divider">✦</div>
            <div className="cta-stat">
              <span className="cta-stat-rune">ᛟ</span>
              <strong className="cta-stat-num">∞</strong>
              <span className="cta-stat-label">Personagens</span>
            </div>
            <div className="cta-stat-divider">✦</div>
            <div className="cta-stat">
              <span className="cta-stat-rune">ᚱ</span>
              <strong className="cta-stat-num">100%</strong>
              <span className="cta-stat-label">Gratuito</span>
            </div>
          </div>

          {/* Ações */}
          <div className="cta-actions">
            <Link to="/register" className="btn btn-primary btn-lg cta-btn-main" id="cta-register-final">
              Começar Agora — É Grátis
            </Link>
            <Link to="/login" className="cta-link-secondary">
              Já tenho uma conta →
            </Link>
          </div>

          {/* Divider rúnico decorativo */}
          <div className="cta-bottom-rune">ᛏ</div>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer className="footer" id="footer">
        <p className="footer-brand">Scrollforge</p>
        <p className="footer-tagline">Forje suas lendas. Escreva seu destino.</p>
        <p className="footer-copy">© {new Date().getFullYear()} Scrollforge. Todos os direitos reservados.</p>
      </footer>
    </div>
  );
}
