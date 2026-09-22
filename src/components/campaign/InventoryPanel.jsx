import { useEffect, useState, useRef } from 'react';
import { useToast } from '../../contexts/ToastContext';
import { campaignsApi } from '../../api/campaigns';

function AddItemModal({ importedItems, onClose, onAdd }) {
  const toast = useToast();
  const [selected, setSelected] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [saving, setSaving]     = useState(false);

  const handleConfirm = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await onAdd(selected, quantity);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="cc-modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="cc-modal">
        <div className="cc-modal-header">
          <span className="cc-modal-title">Adicionar Item ao Inventário</span>
          <button className="dice-close-btn" onClick={onClose}>✕</button>
        </div>

        <div className="form-group">
          <label className="form-label">Item</label>
          <select
            className="form-input form-select"
            value={selected}
            onChange={e => setSelected(e.target.value)}
          >
            <option value="">Selecione um item...</option>
            {importedItems.map(item => (
              <option key={item.import_id} value={item.import_id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label className="form-label">Quantidade</label>
          <input
            type="number"
            min={1}
            className="form-input"
            value={quantity}
            onChange={e => setQuantity(Math.max(1, Number(e.target.value)))}
          />
        </div>

        <div className="cc-modal-footer">
          <button
            className="btn btn-primary"
            onClick={handleConfirm}
            disabled={!selected || saving}
          >
            {saving ? 'Adicionando...' : 'Adicionar'}
          </button>
          <button className="btn btn-ghost" onClick={onClose}>Cancelar</button>
        </div>
      </div>
    </div>
  );
}

function InventoryItemRow({ entry, campaignId, characterId, onUpdate, onRemove }) {
  const toast = useToast();
  const [editingNotes, setEditingNotes]   = useState(false);
  const [noteDraft, setNoteDraft]         = useState(entry.notes || '');
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [updating, setUpdating]           = useState(false);
  const [removing, setRemoving]           = useState(false);
  const noteRef = useRef(null);

  const patch = async (data) => {
    setUpdating(true);
    try {
      const res = await campaignsApi.updateInventoryItem(campaignId, characterId, entry.inventory_id, data);
      onUpdate(res.data);
    } catch {
      toast.error('Erro', 'Não foi possível atualizar o item.');
    } finally {
      setUpdating(false);
    }
  };

  const handleEquip = () => patch({ equipped: !entry.equipped });

  const handleQuantity = (delta) => {
    const next = Math.max(1, (entry.quantity ?? 1) + delta);
    patch({ quantity: next });
  };

  const handleQuantityInput = (val) => {
    const next = Math.max(1, Number(val));
    if (next !== entry.quantity) patch({ quantity: next });
  };

  const handleNoteSave = () => {
    setEditingNotes(false);
    if (noteDraft !== (entry.notes || '')) patch({ notes: noteDraft });
  };

  const handleRemove = async () => {
    if (!confirmRemove) { setConfirmRemove(true); return; }
    setRemoving(true);
    try {
      await campaignsApi.removeInventoryItem(campaignId, characterId, entry.inventory_id);
      onRemove(entry.inventory_id);
    } catch {
      toast.error('Erro', 'Não foi possível remover o item.');
      setRemoving(false);
    }
  };

  return (
    <div className="content-section-item" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '0.5rem', padding: '0.75rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        {/* Thumbnail */}
        <div className="content-section-thumb" style={{ flexShrink: 0 }}>
          {entry.thumbnail_url
            ? <img src={entry.thumbnail_url} alt={entry.name} />
            : <span>⚔</span>}
        </div>

        {/* Nome + badges */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
            <span className="content-section-name">{entry.name}</span>
            {entry.equipped && (
              <span
                style={{
                  fontSize: '0.7rem',
                  padding: '0.1rem 0.45rem',
                  borderRadius: '99px',
                  background: 'var(--color-accent)',
                  color: '#000',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                }}
              >
                Equipado
              </span>
            )}
          </div>
        </div>

        {/* Controles de quantidade */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', flexShrink: 0 }}>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ padding: '0.15rem 0.45rem', minWidth: 0 }}
            disabled={updating || (entry.quantity ?? 1) <= 1}
            onClick={() => handleQuantity(-1)}
          >
            −
          </button>
          <input
            type="number"
            min={1}
            className="form-input"
            style={{ width: '3.5rem', padding: '0.2rem 0.35rem', textAlign: 'center', fontSize: '0.85rem' }}
            value={entry.quantity ?? 1}
            disabled={updating}
            onChange={e => handleQuantityInput(e.target.value)}
          />
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ padding: '0.15rem 0.45rem', minWidth: 0 }}
            disabled={updating}
            onClick={() => handleQuantity(1)}
          >
            +
          </button>
        </div>

        {/* Equipar/Desequipar */}
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          style={{ flexShrink: 0 }}
          disabled={updating}
          onClick={handleEquip}
        >
          {entry.equipped ? 'Desequipar' : 'Equipar'}
        </button>

        {/* Remover */}
        <button
          type="button"
          className={`btn btn-sm ${confirmRemove ? 'btn-danger' : 'btn-ghost'} content-section-remove`}
          disabled={removing}
          onClick={handleRemove}
          title={confirmRemove ? 'Clique para confirmar' : 'Remover'}
        >
          {removing ? '...' : confirmRemove ? 'Confirmar' : '×'}
        </button>
        {confirmRemove && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setConfirmRemove(false)}
          >
            Cancelar
          </button>
        )}
      </div>

      {/* Notas */}
      {editingNotes ? (
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start' }}>
          <textarea
            ref={noteRef}
            className="form-input"
            rows={2}
            style={{ flex: 1, fontSize: '0.82rem' }}
            value={noteDraft}
            onChange={e => setNoteDraft(e.target.value)}
            placeholder="Anotações sobre o item..."
            autoFocus
          />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleNoteSave} disabled={updating}>
              Salvar
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setEditingNotes(false); setNoteDraft(entry.notes || ''); }}>
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <div
          style={{ fontSize: '0.8rem', color: 'var(--text-muted)', cursor: 'pointer', paddingLeft: '0.25rem' }}
          onClick={() => setEditingNotes(true)}
          title="Clique para editar anotações"
        >
          {entry.notes
            ? <span>{entry.notes}</span>
            : <span style={{ fontStyle: 'italic' }}>Adicionar anotação...</span>}
        </div>
      )}
    </div>
  );
}

export function InventoryPanel({ campaignId, characterId, importedItems, isGM }) {
  const toast = useToast();
  const [inventory, setInventory]     = useState([]);
  const [loading, setLoading]         = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);

  const allItemImports = (importedItems || []).filter(e => e.content_type === 'item');
  const itemImports    = isGM ? allItemImports : allItemImports.filter(e => e.starter === true);

  useEffect(() => {
    if (!characterId) return;
    setLoading(true);
    campaignsApi.listInventory(campaignId, characterId)
      .then(res => setInventory(res.data || []))
      .catch(() => toast.error('Erro', 'Não foi possível carregar o inventário.'))
      .finally(() => setLoading(false));
  }, [campaignId, characterId]);

  const handleAdd = async (importId, quantity) => {
    try {
      const res = await campaignsApi.addInventoryItem(campaignId, characterId, { import_id: importId, quantity });
      setInventory(res.data || []);
    } catch (err) {
      toast.error('Erro', err.response?.data?.error || 'Não foi possível adicionar o item.');
      throw err;
    }
  };

  const handleUpdate = (updated) => {
    setInventory(prev => prev.map(e => e.inventory_id === updated.inventory_id ? updated : e));
  };

  const handleRemove = (removedId) => {
    setInventory(prev => prev.filter(e => e.inventory_id !== removedId));
  };

  if (loading) return (
    <div className="chars-loading" style={{ padding: '2rem 0' }}>Carregando inventário...</div>
  );

  return (
    <div className="content-section">
      <div className="content-section-bar">
        <span style={{ fontFamily: 'var(--font-heading)', fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
          {inventory.length} {inventory.length === 1 ? 'item' : 'itens'}
        </span>
        {itemImports.length > 0 && (
          <button className="btn btn-primary btn-sm" onClick={() => setShowAddModal(true)}>
            + Adicionar Item
          </button>
        )}
      </div>

      {inventory.length === 0 ? (
        <div className="cc-empty">
          <p>Nenhum item no inventário.</p>
          {itemImports.length > 0 && (
            <button
              className="btn btn-primary btn-sm"
              style={{ marginTop: '0.75rem' }}
              onClick={() => setShowAddModal(true)}
            >
              + Adicionar Item
            </button>
          )}
          {itemImports.length === 0 && (
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
              Nenhum item importado na campanha ainda.
            </p>
          )}
        </div>
      ) : (
        <div className="content-section-list">
          {inventory.map(entry => (
            <InventoryItemRow
              key={entry.inventory_id}
              entry={entry}
              campaignId={campaignId}
              characterId={characterId}
              onUpdate={handleUpdate}
              onRemove={handleRemove}
            />
          ))}
        </div>
      )}

      {showAddModal && (
        <AddItemModal
          importedItems={itemImports}
          onClose={() => setShowAddModal(false)}
          onAdd={handleAdd}
        />
      )}
    </div>
  );
}
