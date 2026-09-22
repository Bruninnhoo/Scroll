import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { useToast } from '../contexts/ToastContext';
import { campaignsApi } from '../api/campaigns';

function CampaignBanner({ coverImageUrl, name, children }) {
  const [loaded, setLoaded] = useState(!coverImageUrl);

  useEffect(() => {
    if (!coverImageUrl) { setLoaded(true); return; }
    setLoaded(false);
    const img = new Image();
    img.onload  = () => setLoaded(true);
    img.onerror = () => setLoaded(true);
    img.src = coverImageUrl;
    return () => { img.onload = null; img.onerror = null; };
  }, [coverImageUrl]);

  return (
    <div
      className="camp-card-banner"
      style={
        !loaded
          ? {}
          : coverImageUrl
          ? { backgroundImage: `url(${coverImageUrl})` }
          : { background: getCampaignGradient(name) }
      }
    >
      {!loaded && <div className="skeleton-banner" style={{ position: 'absolute', inset: 0, borderRadius: 'inherit' }} />}
      {loaded && !coverImageUrl && (
        <div className="camp-card-banner-initials">{getInitials(name)}</div>
      )}
      {children}
    </div>
  );
}

function getInitials(name) {
  if (!name) return '?';
  return name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
}

const CAMP_GRADIENTS = [
  'linear-gradient(135deg, #1a1040 0%, #5a1a5a 100%)',
  'linear-gradient(135deg, #0a2240 0%, #0a4a3a 100%)',
  'linear-gradient(135deg, #3a1400 0%, #6a3000 100%)',
  'linear-gradient(135deg, #0e2a0e 0%, #1a5a30 100%)',
  'linear-gradient(135deg, #28083a 0%, #4a1060 100%)',
  'linear-gradient(135deg, #2a0808 0%, #5a1010 100%)',
];

function getCampaignGradient(name) {
  if (!name) return CAMP_GRADIENTS[0];
  return CAMP_GRADIENTS[name.charCodeAt(0) % CAMP_GRADIENTS.length];
}

const STATUS_META = {
  active:    { label: 'Ativa',      cls: 'active' },
  on_hiatus: { label: 'Em Hiato',   cls: 'on-hiatus' },
  finished:  { label: 'Finalizada', cls: 'finished' },
  archived:  { label: 'Arquivada',  cls: 'archived' },
};

function StatusBadge({ status }) {
  const meta = STATUS_META[status] ?? STATUS_META.active;
  return (
    <span className={`camp-status-badge ${meta.cls}`}>
      {meta.label}
    </span>
  );
}

function RoleBadge({ isOwner }) {
  return (
    <span className={`camp-role-badge ${isOwner ? 'owner' : 'member'}`}>
      {isOwner ? 'Mestre' : 'Jogador'}
    </span>
  );
}

export function Campaigns() {
  const toast     = useToast();
  const navigate  = useNavigate();
  const [campaigns, setCampaigns]   = useState([]);
  const [loading, setLoading]       = useState(true);
  const [showJoin, setShowJoin]     = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [joining, setJoining]       = useState(false);

  const [openMenuId, setOpenMenuId]   = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null); // campaign object
  const [deleteLibrary, setDeleteLibrary] = useState(false);
  const [deleting, setDeleting]       = useState(false);
  const [confirmLeave, setConfirmLeave]   = useState(null); // campaign object
  const [leaving, setLeaving]         = useState(false);

  const [activeSection, setActiveSection] = useState('ativas');
  const [archivedCampaigns, setArchivedCampaigns] = useState([]);
  const [archivedLoading, setArchivedLoading]     = useState(false);
  const [archivedLoaded, setArchivedLoaded]       = useState(false);
  const [restoring, setRestoring]                 = useState(null); // campaign id

  useEffect(() => {
    campaignsApi.list()
      .then(res => setCampaigns(res.data))
      .catch(() => toast.error('Erro', 'Não foi possível carregar as campanhas.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!openMenuId) return;
    const close = () => setOpenMenuId(null);
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [openMenuId]);

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await campaignsApi.delete(confirmDelete.id, deleteLibrary ? { delete_library: true } : {});
      setCampaigns(prev => prev.filter(c => c.id !== confirmDelete.id));
      setArchivedCampaigns(prev => prev.filter(c => c.id !== confirmDelete.id));
      toast.success('Campanha Removida', `"${confirmDelete.name}" foi excluída.`);
      setConfirmDelete(null);
      setDeleteLibrary(false);
    } catch {
      toast.error('Erro', 'Não foi possível excluir a campanha.');
    } finally {
      setDeleting(false);
    }
  };

  const handleLeave = async () => {
    if (!confirmLeave) return;
    setLeaving(true);
    try {
      await campaignsApi.leave(confirmLeave.id);
      setCampaigns(prev => prev.filter(c => c.id !== confirmLeave.id));
      setArchivedCampaigns(prev => prev.filter(c => c.id !== confirmLeave.id));
      toast.success('Você saiu', `Saiu de "${confirmLeave.name}".`);
      setConfirmLeave(null);
    } catch (err) {
      toast.error('Erro', err.response?.data?.error || 'Não foi possível sair.');
    } finally {
      setLeaving(false);
    }
  };

  const handleJoin = async (e) => {
    e.preventDefault();
    if (!inviteCode.trim()) return;
    setJoining(true);
    try {
      const res = await campaignsApi.join(inviteCode.trim());
      setCampaigns(prev => [res.data, ...prev]);
      toast.success('Bem-vindo!', `Você entrou em "${res.data.name}".`);
      setShowJoin(false);
      setInviteCode('');
    } catch (err) {
      const msg = err.response?.data?.error || 'Código inválido ou campanha indisponível.';
      toast.error('Erro ao entrar', msg);
    } finally {
      setJoining(false);
    }
  };

  const handleRestore = async (c) => {
    setRestoring(c.id);
    try {
      await campaignsApi.update(c.id, { status: 'active' });
      setArchivedCampaigns(prev => prev.filter(x => x.id !== c.id));
      setCampaigns(prev => [{ ...c, status: 'active' }, ...prev]);
      toast.success('Campanha Reativada', `"${c.name}" está ativa novamente.`);
    } catch {
      toast.error('Erro', 'Não foi possível reativar a campanha.');
    } finally {
      setRestoring(null);
    }
  };

  return (
    <div className="chars-page">
      <Navbar />

      <div className="container">

        <div className="chars-header">
          <div>
            <p className="chars-overline">Salão das Aventuras</p>
            <h1 className="chars-title">Minhas Campanhas</h1>
          </div>
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button className="btn btn-ghost" onClick={() => setShowJoin(true)}>
              ᛚ Entrar com Código
            </button>
            <Link to="/campaigns/new" className="btn btn-primary">
              ᛚ Nova Campanha
            </Link>
          </div>
        </div>

        {/* ── Section tabs ── */}
        <div className="camp-section-tabs">
          <button
            className={`camp-section-tab${activeSection === 'ativas' ? ' camp-section-tab--active' : ''}`}
            onClick={() => setActiveSection('ativas')}
          >
            Ativas
            {campaigns.length > 0 && <span className="camp-tab-badge">{campaigns.length}</span>}
          </button>
          <button
            className={`camp-section-tab${activeSection === 'arquivadas' ? ' camp-section-tab--active' : ''}`}
            onClick={() => {
              setActiveSection('arquivadas');
              if (!archivedLoaded && !archivedLoading) {
                setArchivedLoading(true);
                campaignsApi.list({ include_archived: true })
                  .then(res => {
                    setArchivedCampaigns((res.data || []).filter(c => c.status === 'archived'));
                    setArchivedLoaded(true);
                  })
                  .catch(() => toast.error('Erro', 'Não foi possível carregar arquivadas.'))
                  .finally(() => setArchivedLoading(false));
              }
            }}
          >
            Arquivadas
            {archivedLoaded && archivedCampaigns.length > 0 && (
              <span className="camp-tab-badge">{archivedCampaigns.length}</span>
            )}
          </button>
        </div>

        {/* ── Join modal ── */}
        {showJoin && (
          <div className="camp-join-backdrop" onMouseDown={e => e.target === e.currentTarget && setShowJoin(false)}>
            <div className="camp-join-modal">
              <div className="camp-join-title">Entrar em Campanha</div>
              <p className="camp-join-desc">
                Insira o código de convite fornecido pelo Mestre.
              </p>
              <form onSubmit={handleJoin}>
                <input
                  className="form-input camp-join-input"
                  value={inviteCode}
                  onChange={e => setInviteCode(e.target.value.toUpperCase())}
                  placeholder="Ex: AB12CD34"
                  maxLength={8}
                  autoFocus
                />
                <div className="camp-join-actions">
                  <button type="submit" className="btn btn-primary" disabled={joining || !inviteCode.trim()}>
                    {joining ? 'Entrando...' : 'Entrar'}
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => { setShowJoin(false); setInviteCode(''); }}>
                    Cancelar
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {activeSection === 'ativas' && (loading ? (
          <div className="chars-grid">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="camp-card-skeleton">
                <div className="skeleton-banner" />
                <div className="camp-card-body">
                  <div className="skeleton-line skeleton-line-lg" />
                  <div className="skeleton-line skeleton-line-sm" />
                  <div className="skeleton-badges">
                    <div className="skeleton-badge" />
                    <div className="skeleton-badge" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : campaigns.length === 0 ? (
          <div className="chars-empty">
            <div className="chars-empty-rune">ᛚ</div>
            <p className="chars-empty-title">Nenhuma campanha ainda</p>
            <p className="chars-empty-desc">
              Crie uma nova campanha ou entre com um código de convite.
            </p>
            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1.5rem', justifyContent: 'center' }}>
              <button className="btn btn-ghost" onClick={() => setShowJoin(true)}>Entrar com Código</button>
              <Link to="/campaigns/new" className="btn btn-primary">Criar Campanha</Link>
            </div>
          </div>
        ) : (
          <div className="chars-grid">
            {campaigns.map(c => (
              <div
                key={c.id}
                className="camp-card-root"
                onClick={() => navigate(`/campaigns/${c.id}`)}
              >
                {/* Banner superior */}
                <CampaignBanner coverImageUrl={c.cover_image_url} name={c.name}>
                  {/* Menu de contexto */}
                  <div className="camp-card-menu-wrap" onClick={e => e.stopPropagation()}>
                    <button
                      className="camp-card-menu-btn"
                      title="Opções"
                      onClick={e => {
                        e.stopPropagation();
                        setOpenMenuId(openMenuId === c.id ? null : c.id);
                      }}
                    >
                      <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                        <circle cx="8" cy="3" r="1.4"/>
                        <circle cx="8" cy="8" r="1.4"/>
                        <circle cx="8" cy="13" r="1.4"/>
                      </svg>
                    </button>

                    {openMenuId === c.id && (
                      <div className="camp-card-dropdown">
                        {c.is_owner ? (
                          <>
                            <button
                              className="camp-card-dropdown-item"
                              onClick={() => { setOpenMenuId(null); navigate(`/campaigns/${c.id}/edit`); }}
                            >
                              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M11 2l3 3-8 8H3v-3l8-8z"/>
                              </svg>
                              Editar Campanha
                            </button>
                            <div className="camp-card-dropdown-divider" />
                            <button
                              className="camp-card-dropdown-item danger"
                              onClick={() => { setOpenMenuId(null); setConfirmDelete(c); }}
                            >
                              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="2 4 14 4"/><path d="M5 4V2h6v2M6 7v5M10 7v5"/><path d="M3 4l1 10h8l1-10"/>
                              </svg>
                              Excluir
                            </button>
                          </>
                        ) : (
                          <button
                            className="camp-card-dropdown-item danger"
                            onClick={() => { setOpenMenuId(null); setConfirmLeave(c); }}
                          >
                            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M10 3h3a1 1 0 011 1v8a1 1 0 01-1 1h-3M7 11l4-3-4-3M1 8h9"/>
                            </svg>
                            Sair da Campanha
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </CampaignBanner>

                {/* Corpo inferior */}
                <div className="camp-card-body">
                  <div className="camp-card-name">{c.name}</div>
                  {(c.system_name || (Array.isArray(c.tags) && c.tags.length > 0)) && (
                    <div className="lib-card-tags" style={{ marginBottom: '0.4rem' }}>
                      {c.system_name && <span className="lib-tag lib-tag--system">{c.system_name}</span>}
                      {Array.isArray(c.tags) && c.tags.slice(0, 3).map(t => (
                        <span key={t} className="lib-tag">{t}</span>
                      ))}
                    </div>
                  )}
                  <div className="camp-card-badges">
                    <RoleBadge isOwner={c.is_owner} />
                    <StatusBadge status={c.status} />
                    <span className="camp-member-count">
                      {c.member_count} jogador{c.member_count !== 1 ? 'es' : ''}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ))}

        {activeSection === 'arquivadas' && (
          archivedLoading ? (
            <div className="chars-grid">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="camp-card-skeleton">
                  <div className="skeleton-banner" />
                  <div className="camp-card-body">
                    <div className="skeleton-line skeleton-line-lg" />
                    <div className="skeleton-line skeleton-line-sm" />
                    <div className="skeleton-badges">
                      <div className="skeleton-badge" />
                      <div className="skeleton-badge" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : archivedCampaigns.length === 0 ? (
            <div className="chars-empty">
              <div className="chars-empty-rune">🗄</div>
              <p className="chars-empty-title">Nenhuma campanha arquivada</p>
              <p className="chars-empty-desc">
                Campanhas arquivadas ficam aqui preservadas para consulta.
              </p>
            </div>
          ) : (
            <div className="chars-grid">
              {archivedCampaigns.map(c => (
                <div
                  key={c.id}
                  className="camp-card-root"
                  onClick={() => navigate(`/campaigns/${c.id}`)}
                >
                  <CampaignBanner coverImageUrl={c.cover_image_url} name={c.name}>
                    <div className="camp-card-menu-wrap" onClick={e => e.stopPropagation()}>
                      <button
                        className="camp-card-menu-btn"
                        title="Opções"
                        onClick={e => {
                          e.stopPropagation();
                          setOpenMenuId(openMenuId === c.id ? null : c.id);
                        }}
                      >
                        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                          <circle cx="8" cy="3" r="1.4"/>
                          <circle cx="8" cy="8" r="1.4"/>
                          <circle cx="8" cy="13" r="1.4"/>
                        </svg>
                      </button>
                      {openMenuId === c.id && (
                        <div className="camp-card-dropdown">
                          {c.is_owner ? (
                            <>
                              <button
                                className="camp-card-dropdown-item"
                                disabled={restoring === c.id}
                                onClick={e => { e.stopPropagation(); setOpenMenuId(null); handleRestore(c); }}
                              >
                                <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                                  <polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 .49-8.49"/>
                                </svg>
                                {restoring === c.id ? 'Reativando...' : 'Reativar'}
                              </button>
                              <div className="camp-card-dropdown-divider" />
                              <button
                                className="camp-card-dropdown-item danger"
                                onClick={e => { e.stopPropagation(); setOpenMenuId(null); setConfirmDelete(c); }}
                              >
                                <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                                  <polyline points="2 4 14 4"/><path d="M5 4V2h6v2M6 7v5M10 7v5"/><path d="M3 4l1 10h8l1-10"/>
                                </svg>
                                Excluir
                              </button>
                            </>
                          ) : (
                            <button
                              className="camp-card-dropdown-item danger"
                              onClick={e => { e.stopPropagation(); setOpenMenuId(null); setConfirmLeave(c); }}
                            >
                              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M10 3h3a1 1 0 011 1v8a1 1 0 01-1 1h-3M7 11l4-3-4-3M1 8h9"/>
                              </svg>
                              Sair da Campanha
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </CampaignBanner>
                  <div className="camp-card-body">
                    <div className="camp-card-name">{c.name}</div>
                    {(c.system_name || (Array.isArray(c.tags) && c.tags.length > 0)) && (
                      <div className="lib-card-tags" style={{ marginBottom: '0.4rem' }}>
                        {c.system_name && <span className="lib-tag lib-tag--system">{c.system_name}</span>}
                        {Array.isArray(c.tags) && c.tags.slice(0, 3).map(t => (
                          <span key={t} className="lib-tag">{t}</span>
                        ))}
                      </div>
                    )}
                    <div className="camp-card-badges">
                      <RoleBadge isOwner={c.is_owner} />
                      <StatusBadge status={c.status} />
                      <span className="camp-member-count">
                        {c.member_count} jogador{c.member_count !== 1 ? 'es' : ''}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        )}

      </div>

      {/* Modal de confirmação — Excluir */}
      {confirmDelete && (
        <div className="confirm-modal-backdrop" onClick={() => { setConfirmDelete(null); setDeleteLibrary(false); }}>
          <div className="confirm-modal" onClick={e => e.stopPropagation()}>
            <h3 className="confirm-modal-title">Excluir campanha?</h3>
            <p className="confirm-modal-body">
              <strong style={{ color: 'var(--text-bright)' }}>{confirmDelete.name}</strong> e todo o seu
              conteúdo serão removidos permanentemente. Esta ação não pode ser desfeita.
            </p>
            <label className="confirm-modal-check">
              <input
                type="checkbox"
                checked={deleteLibrary}
                onChange={e => setDeleteLibrary(e.target.checked)}
              />
              Excluir também a biblioteca privada vinculada
            </label>
            <div className="confirm-modal-actions">
              <button className="btn btn-ghost btn-sm" onClick={() => { setConfirmDelete(null); setDeleteLibrary(false); }} disabled={deleting}>
                Cancelar
              </button>
              <button className="btn btn-danger btn-sm" onClick={handleDelete} disabled={deleting}>
                {deleting ? 'Excluindo...' : 'Confirmar exclusão'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de confirmação — Sair */}
      {confirmLeave && (
        <div className="confirm-modal-backdrop" onClick={() => setConfirmLeave(null)}>
          <div className="confirm-modal" onClick={e => e.stopPropagation()}>
            <h3 className="confirm-modal-title">Sair da campanha?</h3>
            <p className="confirm-modal-body">
              Você irá sair de <strong style={{ color: 'var(--text-bright)' }}>{confirmLeave.name}</strong>.
              Para voltar precisará de um novo código de convite.
            </p>
            <div className="confirm-modal-actions">
              <button className="btn btn-ghost btn-sm" onClick={() => setConfirmLeave(null)} disabled={leaving}>
                Cancelar
              </button>
              <button className="btn btn-danger btn-sm" onClick={handleLeave} disabled={leaving}>
                {leaving ? 'Saindo...' : 'Confirmar saída'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
