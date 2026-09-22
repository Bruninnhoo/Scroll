import { useEffect, useState } from 'react';
import { useToast } from '../../contexts/ToastContext';
import { libraryApi } from '../../api/library';
import { campaignsApi } from '../../api/campaigns';

/**
 * Modal para importar um item da biblioteca para uma campanha.
 *
 * Props:
 *   isOpen       {boolean}
 *   onClose      {() => void}
 *   contentType  {string}  'creatures' | 'items' | 'spells' | 'maps'
 *   contentId    {string | number}
 *   contentName  {string}
 */
export function ImportModal({ isOpen, onClose, contentType, contentId, contentName }) {
  const toast = useToast();

  const [campaigns, setCampaigns]   = useState([]);
  const [campaignId, setCampaignId] = useState('');
  const [customName, setCustomName] = useState('');
  const [overrides, setOverrides]   = useState('');
  const [jsonError, setJsonError]   = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [loading, setLoading]       = useState(false);
  const [saving, setSaving]         = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    setCustomName('');
    setOverrides('');
    setJsonError('');
    setShowAdvanced(false);
    campaignsApi.list()
      .then(res => {
        const gm = (res.data || []).filter(c => c.is_owner);
        setCampaigns(gm);
        if (gm.length > 0) setCampaignId(String(gm[0].id));
        else setCampaignId('');
      })
      .catch(() => toast.error('Erro', 'Não foi possível carregar suas campanhas.'))
      .finally(() => setLoading(false));
  }, [isOpen]);

  const handleOverridesChange = (val) => {
    setOverrides(val);
    setJsonError('');
    if (val.trim()) {
      try { JSON.parse(val); } catch { setJsonError('JSON inválido.'); }
    }
  };

  const handleImport = async () => {
    if (!campaignId || jsonError) return;
    let parsedOverrides;
    try {
      parsedOverrides = overrides.trim() ? JSON.parse(overrides) : undefined;
    } catch {
      setJsonError('JSON inválido.');
      return;
    }
    setSaving(true);
    try {
      await libraryApi.importToCampaign(campaignId, {
        content_type: contentType,
        content_id: contentId,
        custom_name: customName.trim() || undefined,
        overrides: parsedOverrides,
      });
      toast.success('Importado!', `"${contentName}" foi importado para a campanha.`);
      onClose();
    } catch (err) {
      toast.error('Erro', err.response?.data?.error || 'Não foi possível importar.');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="lib-modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="lib-modal lib-modal--lg">
        <div className="lib-modal-header">
          <span className="lib-modal-title">Importar para Campanha</span>
          <button className="lib-modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="lib-modal-body">
          {contentName && (
            <p className="lib-modal-item-name">"{contentName}"</p>
          )}

          {loading ? (
            <div className="chars-loading" style={{ padding: '1rem 0' }}>Carregando campanhas...</div>
          ) : campaigns.length === 0 ? (
            <p className="lib-modal-empty">Você não possui campanhas como Mestre.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {/* Etapa 1: Selecionar campanha */}
              <div className="form-group">
                <label className="form-label">Campanha de destino</label>
                <select
                  className="form-input form-select"
                  value={campaignId}
                  onChange={e => setCampaignId(e.target.value)}
                >
                  {campaigns.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              {/* Etapa 2: Nome personalizado */}
              <div className="form-group">
                <label className="form-label">Nome personalizado <span className="form-label-optional">(opcional)</span></label>
                <input
                  className="form-input"
                  value={customName}
                  onChange={e => setCustomName(e.target.value)}
                  placeholder={contentName || 'Manter nome original'}
                />
              </div>

              {/* Etapa 3: Overrides avançado */}
              <div className="lib-import-advanced">
                <button
                  type="button"
                  className="lib-import-advanced-toggle"
                  onClick={() => setShowAdvanced(v => !v)}
                >
                  {showAdvanced ? '▾' : '▸'} Overrides (avançado)
                </button>
                {showAdvanced && (
                  <div className="form-group" style={{ marginTop: '0.75rem' }}>
                    <label className="form-label">
                      Campos para sobrescrever <span className="form-label-optional">(JSON)</span>
                    </label>
                    <textarea
                      className={`form-input lib-json-editor ${jsonError ? 'input-error' : ''}`}
                      value={overrides}
                      onChange={e => handleOverridesChange(e.target.value)}
                      placeholder={'{\n  "hp": 50,\n  "ac": 15\n}'}
                      rows={5}
                    />
                    {jsonError && <span className="form-error">{jsonError}</span>}
                    <span className="form-hint">
                      Estes valores sobrescreverão os campos originais ao importar.
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="lib-modal-footer">
          <button className="btn btn-ghost" onClick={onClose}>Cancelar</button>
          <button
            className="btn btn-primary"
            onClick={handleImport}
            disabled={saving || !campaignId || loading || campaigns.length === 0 || !!jsonError}
          >
            {saving ? 'Importando...' : 'Confirmar Importação'}
          </button>
        </div>
      </div>
    </div>
  );
}
