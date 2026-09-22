import { useEffect, useState, useCallback, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { useToast } from '../contexts/ToastContext';
import { useAuth } from '../contexts/AuthContext';
import { LibraryCard } from '../components/library/LibraryCard';
import { libraryApi } from '../api/library';
import { rpgSystemsApi } from '../api/rpgSystems';

const SORT_OPTIONS = [
  { value: 'newest',  label: 'Mais recentes'  },
  { value: 'likes',   label: 'Mais curtidos'  },
  { value: 'imports', label: 'Mais importados' },
];

export function Library() {
  const toast    = useToast();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [query,          setQuery]          = useState(searchParams.get('q') || '');
  const [debouncedQuery, setDebouncedQuery] = useState(searchParams.get('q') || '');
  const debounceTimer                       = useRef(null);
  const tagsTimer                           = useRef(null);
  const [systemId,       setSystemId]       = useState(searchParams.get('system_id') || '');
  const [tagsInput,      setTagsInput]      = useState(searchParams.get('tags') || '');
  const [debouncedTags,  setDebouncedTags]  = useState(searchParams.get('tags') || '');
  const [sort,      setSort]      = useState(searchParams.get('sort') || 'newest');
  const [activeTab, setActiveTab] = useState(searchParams.get('tab')  || 'discover');

  const [libraries, setLibraries] = useState([]);
  const [total,     setTotal]     = useState(0);
  const [page,      setPage]      = useState(Number(searchParams.get('page')) || 1);
  const [loading,   setLoading]   = useState(true);

  const [systems, setSystems] = useState([]);

  const PER_PAGE = 20;

  useEffect(() => {
    rpgSystemsApi.list()
      .then(res => setSystems(res.data || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      setDebouncedQuery(query);
      setPage(1);
    }, 400);
    return () => clearTimeout(debounceTimer.current);
  }, [query]);

  useEffect(() => {
    clearTimeout(tagsTimer.current);
    tagsTimer.current = setTimeout(() => {
      setDebouncedTags(tagsInput);
      setPage(1);
    }, 400);
    return () => clearTimeout(tagsTimer.current);
  }, [tagsInput]);

  const fetchLibraries = useCallback(async () => {
    setLoading(true);
    const params = { page, per_page: PER_PAGE, sort };
    if (debouncedQuery) params.q          = debouncedQuery;
    if (systemId)       params.system_id  = systemId;
    if (debouncedTags)  params.tags       = debouncedTags;
    if (activeTab === 'mine'  && user) params.creator_id = user.id;
    if (activeTab === 'liked' && user) params.liked      = 'true';

    try {
      const res = await libraryApi.listLibraries(params);
      const data  = res.data?.data || res.data?.libraries || res.data || [];
      const count = res.data?.total || data.length;
      setLibraries(data);
      setTotal(count);
    } catch {
      toast.error('Erro', 'Não foi possível carregar as bibliotecas.');
    } finally {
      setLoading(false);
    }
  }, [debouncedQuery, systemId, debouncedTags, sort, activeTab, page, user]);

  useEffect(() => { fetchLibraries(); }, [fetchLibraries]);

  // Sincronizar URL — usa debouncedQuery para não poluir o histórico a cada letra
  useEffect(() => {
    const p = { sort, page: String(page), tab: activeTab };
    if (debouncedQuery) p.q         = debouncedQuery;
    if (systemId)       p.system_id = systemId;
    if (tagsInput)      p.tags      = tagsInput;
    setSearchParams(p, { replace: true });
  }, [debouncedQuery, systemId, tagsInput, sort, activeTab, page]);

  const handleLike = async (library) => {
    if (!user) { toast.error('Atenção', 'Faça login para curtir.'); return; }
    try {
      if (library.liked_by_user) {
        await libraryApi.unlike('library', library.id);
      } else {
        await libraryApi.like('library', library.id);
      }
      setLibraries(prev => prev.map(lib =>
        lib.id === library.id
          ? {
              ...lib,
              liked_by_user: !lib.liked_by_user,
              stats: {
                ...lib.stats,
                likes_count: (lib.stats?.likes_count || 0) + (lib.liked_by_user ? -1 : 1),
              },
            }
          : lib
      ));
    } catch {
      toast.error('Erro', 'Não foi possível registrar sua curtida.');
    }
  };

  const totalPages = Math.ceil(total / PER_PAGE);

  return (
    <div className="lib-page">
      <Navbar />

      <div className="container">

        {/* Header */}
        <div className="lib-header">
          <div>
            <p className="chars-overline">Repositório de Conteúdo</p>
            <h1 className="chars-title">Biblioteca</h1>
            {total > 0 && !loading && (
              <p className="lib-header-count">
                {total} {total === 1 ? 'biblioteca encontrada' : 'bibliotecas encontradas'}
              </p>
            )}
          </div>
          {user && (
            <Link to="/library/new" className="btn btn-primary">
              ✦ Nova Biblioteca
            </Link>
          )}
        </div>

        {/* Abas */}
        {user && (
          <div className="lib-tabs">
            <button
              className={`lib-tab-btn ${activeTab === 'discover' ? 'active' : ''}`}
              onClick={() => { setActiveTab('discover'); setPage(1); }}
            >
              Descobrir
            </button>
            <button
              className={`lib-tab-btn ${activeTab === 'liked' ? 'active' : ''}`}
              onClick={() => { setActiveTab('liked'); setPage(1); }}
            >
              Curtidas
            </button>
            <button
              className={`lib-tab-btn ${activeTab === 'mine' ? 'active' : ''}`}
              onClick={() => { setActiveTab('mine'); setPage(1); }}
            >
              Minhas Bibliotecas
            </button>
          </div>
        )}

        {/* Barra de busca e filtros */}
        <form className="lib-filters" onSubmit={e => { e.preventDefault(); setPage(1); }}>
          <input
            className="form-input lib-search-input"
            value={query}
            onChange={e => { setQuery(e.target.value); setPage(1); }}
            placeholder="Buscar por nome ou descrição..."
          />
          <select
            className="form-input form-select"
            value={systemId}
            onChange={e => { setSystemId(e.target.value); setPage(1); }}
          >
            <option value="">Todos os sistemas</option>
            <option value="generic">Genérico</option>
            {systems.map(s => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <input
            className="form-input"
            value={tagsInput}
            onChange={e => { setTagsInput(e.target.value); setPage(1); }}
            placeholder="Tags (ex: undead, boss)"
          />
          <select
            className="form-input form-select"
            value={sort}
            onChange={e => { setSort(e.target.value); setPage(1); }}
          >
            {SORT_OPTIONS.map(o => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </form>

        {/* Grid */}
        {loading ? (
          <div className="chars-loading">Invocando bibliotecas...</div>
        ) : libraries.length === 0 ? (
          <div className="chars-empty">
            <div className="chars-empty-rune">✦</div>
            <p className="chars-empty-title">Nenhuma biblioteca encontrada</p>
            <p className="chars-empty-desc">
              Tente outros filtros ou{' '}
              {user ? (
                <Link to="/library/new">crie a primeira</Link>
              ) : (
                <Link to="/login">faça login para criar</Link>
              )}.
            </p>
          </div>
        ) : (
          <div className="lib-grid">
            {libraries.map(lib => (
              <LibraryCard
                key={lib.id}
                library={lib}
                onLike={handleLike}
                onSystemClick={(sysId, sysName) => {
                  const resolved = sysId || systems.find(s => s.name === sysName)?.id || '';
                  setSystemId(resolved);
                  setPage(1);
                  setActiveTab('discover');
                }}
                onTagClick={(tag) => { setTagsInput(tag); setDebouncedTags(tag); setPage(1); setActiveTab('discover'); }}
              />
            ))}
          </div>
        )}

        {/* Paginação */}
        {!loading && totalPages > 1 && (
          <div className="lib-pagination">
            <button
              className="btn btn-ghost btn-sm"
              disabled={page <= 1}
              onClick={() => setPage(p => Math.max(1, p - 1))}
            >
              Anterior
            </button>
            <span className="lib-pagination-info">
              Página {page} de {totalPages}
            </span>
            <button
              className="btn btn-ghost btn-sm"
              disabled={page >= totalPages}
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            >
              Próxima
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
