import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { libraryApi } from '../../api/library';
import { campaignsApi } from '../../api/campaigns';

const CONTENT_GROUPS = [
  { key: 'creatures', label: 'Criaturas',  icon: '☠' },
  { key: 'items',     label: 'Itens',      icon: '⚔' },
  { key: 'spells',    label: 'Feiticos',   icon: '✦' },
  { key: 'maps',      label: 'Mapas',      icon: '◈' },
];

function CheckboxItem({ item, checked, onChange }) {
  const preview = item.thumbnail_url || item.image_url;
  return (
    <label className="import-lib-item-row">
      <input
        type="checkbox"
        checked={checked}
        onChange={e => onChange(item.id, e.target.checked)}
      />
      {preview ? (
        <img
          src={preview}
          alt={item.name}
          className="import-lib-item-thumb"
        />
      ) : (
        <span className="import-lib-item-icon-placeholder">✦</span>
      )}
      <span className="import-lib-item-name">{item.name}</span>
    </label>
  );
}

function ItemsGroup({ group, items, selected, onToggle, onToggleAll }) {
  if (!items || items.length === 0) return null;
  const allChecked = items.every(it => selected.has(it.id));
  const someChecked = items.some(it => selected.has(it.id));

  return (
    <div className="import-lib-items-group">
      <div className="import-lib-group-header">
        <span className="import-lib-group-label">
          <span className="import-lib-group-icon">{group.icon}</span>
          {group.label} ({items.length})
        </span>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => onToggleAll(group.key, items, !allChecked)}
        >
          {allChecked ? 'Desmarcar todos' : 'Selecionar todos'}
        </button>
      </div>
      <div className="import-lib-items-list">
        {items.map(item => (
          <CheckboxItem
            key={item.id}
            item={item}
            checked={selected.has(item.id)}
            onChange={onToggle}
          />
        ))}
      </div>
    </div>
  );
}

export function ImportLibraryModal({ library, onClose, preselectedCampaignId }) {
  const { user } = useAuth();
  const toast    = useToast();

  // step: 1 = select campaign, 2 = choose mode
  const [step, setStep]           = useState(preselectedCampaignId ? 2 : 1);
  const [campaigns, setCampaigns] = useState([]);
  const [campaignsLoading, setCampaignsLoading] = useState(!preselectedCampaignId);
  const [selectedCampaignId, setSelectedCampaignId] = useState(preselectedCampaignId || '');

  const [mode, setMode]           = useState(null); // 'full' | 'partial'
  const [fullLibrary, setFullLibrary] = useState(null);
  const [libLoading, setLibLoading]   = useState(false);

  const [selectedItems, setSelectedItems] = useState(new Set());
  // content_id → import_id dos itens já importados desta biblioteca
  const [existingImportMap, setExistingImportMap] = useState({});

  const [importing, setImporting] = useState(false);
  const [result, setResult]       = useState(null); // { imported_count, private_library_id }

  // Fetch campaigns on step 1
  useEffect(() => {
    if (preselectedCampaignId) return;
    campaignsApi.list()
      .then(res => {
        const all  = res.data?.data || res.data || [];
        const mine = all.filter(c => c.is_owner);
        setCampaigns(mine);
        if (mine.length > 0) setSelectedCampaignId(mine[0].id || mine[0]._id || '');
      })
      .catch(() => toast.error('Erro', 'Nao foi possivel carregar as campanhas.'))
      .finally(() => setCampaignsLoading(false));
  }, [preselectedCampaignId]);

  // Fetch full library + existing imports when partial mode is selected
  useEffect(() => {
    if (mode !== 'partial' || fullLibrary) return;
    setLibLoading(true);

    const campaignId = selectedCampaignId;
    Promise.all([
      libraryApi.getLibrary(library.id),
      campaignId ? campaignsApi.listImports(campaignId) : Promise.resolve({ data: [] }),
    ])
      .then(([libRes, importsRes]) => {
        const contents = libRes.data.contents || libRes.data;
        setFullLibrary(contents);

        // Pré-marcar itens já importados desta biblioteca e guardar mapa content_id → import_id
        const libId = library.id || library._id;
        const existingEntries = (importsRes.data || [])
          .filter(e => e.library_id === libId);
        if (existingEntries.length > 0) {
          setSelectedItems(new Set(existingEntries.map(e => e.content_id)));
          const map = {};
          existingEntries.forEach(e => { map[e.content_id] = e.import_id; });
          setExistingImportMap(map);
        }
      })
      .catch(() => toast.error('Erro', 'Nao foi possivel carregar o conteudo da biblioteca.'))
      .finally(() => setLibLoading(false));
  }, [mode, library.id, fullLibrary, selectedCampaignId]);

  const handleToggleItem = useCallback((itemId, checked) => {
    setSelectedItems(prev => {
      const next = new Set(prev);
      if (checked) next.add(itemId);
      else next.delete(itemId);
      return next;
    });
  }, []);

  const handleToggleAll = useCallback((groupKey, items, check) => {
    setSelectedItems(prev => {
      const next = new Set(prev);
      items.forEach(it => {
        if (check) next.add(it.id);
        else next.delete(it.id);
      });
      return next;
    });
  }, []);

  const buildPartialPayload = () => {
    if (!fullLibrary) return [];
    const result = [];
    CONTENT_GROUPS.forEach(({ key }) => {
      const items = fullLibrary[key] || [];
      items.forEach(it => {
        const itemKey = it.id || it._id;
        if (selectedItems.has(itemKey)) {
          result.push({ type: key.replace(/s$/, ''), id: itemKey });
        }
      });
    });
    return result;
  };

  const handleImport = async () => {
    if (!selectedCampaignId || !mode) return;

    setImporting(true);
    try {
      const libId = library.id || library._id;

      if (mode === 'full') {
        const res = await libraryApi.importLibrary(selectedCampaignId, { library_id: libId, mode: 'full' });
        setResult(res.data);
        return;
      }

      // Modo parcial: remover desmarcados + adicionar todos selecionados (backend ignora duplicatas)
      const item_ids = buildPartialPayload();
      const toRemove = Object.entries(existingImportMap)
        .filter(([contentId]) => !selectedItems.has(contentId))
        .map(([, importId]) => importId);

      if (item_ids.length === 0 && toRemove.length === 0) {
        onClose();
        return;
      }

      await Promise.all(
        toRemove.map(importId => campaignsApi.removeImport(selectedCampaignId, importId))
      );

      let imported_count = 0;
      if (item_ids.length > 0) {
        const res = await libraryApi.importLibrary(selectedCampaignId, {
          library_id: libId,
          mode: 'partial',
          item_ids,
        });
        imported_count = res.data?.imported_count ?? 0;
      }

      setResult({ imported_count, removed_count: toRemove.length });
    } catch (err) {
      toast.error('Erro', err.response?.data?.error || 'Nao foi possivel importar a biblioteca.');
    } finally {
      setImporting(false);
    }
  };

  const selectedCampaign = campaigns.find(c => c.id === selectedCampaignId || c._id === selectedCampaignId);

  const partialCount = selectedItems.size;
  const canConfirm = mode === 'full' || (mode === 'partial' && partialCount > 0);

  const handleBackdropClick = e => {
    if (e.target === e.currentTarget) onClose();
  };

  // ── Success screen ──
  if (result) {
    return (
      <div className="import-lib-modal" onClick={handleBackdropClick}>
        <div className="import-lib-panel">
          <div className="import-lib-success">
            <div className="import-lib-success-icon">✓</div>
            <div className="import-lib-success-msg">
              {result.imported_count > 0 && `${result.imported_count} ${result.imported_count === 1 ? 'item importado' : 'itens importados'}`}
              {result.imported_count > 0 && result.removed_count > 0 && ' · '}
              {result.removed_count > 0 && `${result.removed_count} ${result.removed_count === 1 ? 'item removido' : 'itens removidos'}`}
            </div>
            {result.private_library_id && (
              <p className="import-lib-success-hint">
                Uma biblioteca privada foi criada com os itens selecionados.
              </p>
            )}
            <button className="btn btn-primary" onClick={onClose}>Fechar</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="import-lib-modal" onClick={handleBackdropClick}>
      <div className="import-lib-panel">

        {/* Header */}
        <div className="import-lib-header">
          <div className="import-lib-header-info">
            {library.thumbnail_url ? (
              <img src={library.thumbnail_url} alt={library.name} className="import-lib-header-thumb" />
            ) : (
              <div className="import-lib-header-thumb import-lib-header-thumb--placeholder">✦</div>
            )}
            <div>
              <div className="import-lib-header-label">Importar Biblioteca</div>
              <div className="import-lib-header-name">{library.name}</div>
            </div>
          </div>
          <button className="dice-close-btn" onClick={onClose}>✕</button>
        </div>

        {/* Step indicator */}
        {!preselectedCampaignId && (
          <div className="import-lib-steps">
            <span className={`import-lib-step-dot ${step >= 1 ? 'active' : ''}`}>1</span>
            <span className="import-lib-step-line" />
            <span className={`import-lib-step-dot ${step >= 2 ? 'active' : ''}`}>2</span>
          </div>
        )}

        <div className="import-lib-body">

          {/* ── Step 1: Select campaign ── */}
          {step === 1 && (
            <div className="import-lib-step">
              <div className="import-lib-step-title">Selecionar Campanha</div>

              {campaignsLoading ? (
                <div className="chars-loading" style={{ padding: '1rem 0' }}>Carregando campanhas...</div>
              ) : campaigns.length === 0 ? (
                <p className="import-lib-empty">Você não possui campanhas como Mestre.</p>
              ) : (
                <select
                  className="form-input form-select"
                  value={selectedCampaignId}
                  onChange={e => setSelectedCampaignId(e.target.value)}
                >
                  <option value="">Escolha uma campanha...</option>
                  {campaigns.map(c => (
                    <option key={c.id || c._id} value={c.id || c._id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {/* ── Step 2: Choose mode ── */}
          {step === 2 && (
            <div className="import-lib-step">
              <div className="import-lib-step-title">Como deseja importar?</div>

              <div className="import-lib-mode-cards">
                <button
                  type="button"
                  className={`import-lib-mode-card ${mode === 'full' ? 'import-lib-mode-card--active' : ''}`}
                  onClick={() => setMode('full')}
                >
                  <span className="import-lib-mode-icon">⬇</span>
                  <span className="import-lib-mode-title">Importar tudo</span>
                  <span className="import-lib-mode-desc">Todas as criaturas, itens, feiticos e mapas</span>
                </button>

                <button
                  type="button"
                  className={`import-lib-mode-card ${mode === 'partial' ? 'import-lib-mode-card--active' : ''}`}
                  onClick={() => setMode('partial')}
                >
                  <span className="import-lib-mode-icon">☑</span>
                  <span className="import-lib-mode-title">Selecionar itens</span>
                  <span className="import-lib-mode-desc">Escolha quais conteudos importar</span>
                </button>
              </div>

              {mode === 'partial' && (
                <>
                  {libLoading ? (
                    <div className="chars-loading" style={{ padding: '1rem 0' }}>Carregando conteudo...</div>
                  ) : fullLibrary ? (
                    <>
                      <div className="import-lib-banner">
                        Os itens selecionados serao adicionados a uma biblioteca privada com o nome da campanha.
                      </div>
                      <div className="import-lib-groups">
                        {CONTENT_GROUPS.map(group => (
                          <ItemsGroup
                            key={group.key}
                            group={group}
                            items={(fullLibrary[group.key] || []).map(it => ({
                              ...it,
                              id: it.id || it._id,
                            }))}
                            selected={selectedItems}
                            onToggle={handleToggleItem}
                            onToggleAll={handleToggleAll}
                          />
                        ))}
                        {CONTENT_GROUPS.every(g => !(fullLibrary[g.key]?.length)) && (
                          <p className="import-lib-empty">Esta biblioteca nao possui conteudo ainda.</p>
                        )}
                      </div>
                      <div className="import-lib-count-hint">
                        {partialCount === 0 ? '0 selecionados' : `${partialCount} ${partialCount === 1 ? 'item selecionado' : 'itens selecionados'}`}
                      </div>
                    </>
                  ) : null}
                </>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="import-lib-footer">
          {step === 1 && (
            <>
              <button
                className="btn btn-primary"
                disabled={!selectedCampaignId}
                onClick={() => setStep(2)}
              >
                Proximo
              </button>
              <button className="btn btn-ghost" onClick={onClose}>Cancelar</button>
            </>
          )}
          {step === 2 && (
            <>
              <button
                className="btn btn-primary"
                disabled={!mode || !canConfirm || importing}
                onClick={handleImport}
              >
                {importing ? 'Importando...' : 'Importar'}
              </button>
              {!preselectedCampaignId && (
                <button className="btn btn-ghost" onClick={() => setStep(1)}>Voltar</button>
              )}
              <button className="btn btn-ghost" onClick={onClose}>Cancelar</button>
            </>
          )}
        </div>

      </div>
    </div>
  );
}
