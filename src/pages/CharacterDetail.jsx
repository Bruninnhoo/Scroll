import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { useToast } from '../contexts/ToastContext';
import { characterTemplatesApi } from '../api/characterTemplates';

const GROUP_LABELS = {
  basic:          'Informações Básicas',
  ability_scores: 'Atributos',
  combat:         'Combate',
};

function getInitials(name) {
  if (!name) return '?';
  return name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
}

function StatBox({ label, value }) {
  return (
    <div className="char-stat-box">
      <div className="char-stat-value">{value ?? '—'}</div>
      <div className="char-stat-label">{label}</div>
    </div>
  );
}

export function CharacterDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [template, setTemplate] = useState(null);
  const [loading, setLoading]   = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    characterTemplatesApi.get(id)
      .then(res => setTemplate(res.data))
      .catch(() => {
        toast.error('Erro', 'Ficha não encontrada.');
        navigate('/characters');
      })
      .finally(() => setLoading(false));
  }, [id]);

  const handleDelete = async () => {
    if (!confirmDelete) { setConfirmDelete(true); return; }
    setDeleting(true);
    try {
      await characterTemplatesApi.delete(id);
      toast.success('Ficha Removida', 'O personagem foi deletado.');
      navigate('/characters');
    } catch {
      toast.error('Erro', 'Não foi possível deletar a ficha.');
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  if (loading) {
    return (
      <div className="chars-page">
        <Navbar />
        <div className="container"><div className="chars-loading">Consultando o grimório...</div></div>
      </div>
    );
  }

  const attrs  = template?.attribute_values ?? {};
  const groups = Object.entries(GROUP_LABELS);

  return (
    <div className="chars-page">
      <Navbar />

      <div className="container">

        {/* ── Header ── */}
        <div className="chars-header">
          <Link to="/characters" className="btn btn-ghost">← Fichas</Link>
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <Link to={`/characters/${id}/edit`} className="btn btn-secondary btn-sm">
              Editar Ficha
            </Link>
            <button
              className={`btn btn-sm ${confirmDelete ? 'btn-primary' : 'btn-danger'}`}
              onClick={handleDelete}
              disabled={deleting}
            >
              {deleting ? 'Deletando...' : confirmDelete ? 'Confirmar exclusão' : 'Deletar'}
            </button>
            {confirmDelete && (
              <button className="btn btn-ghost btn-sm" onClick={() => setConfirmDelete(false)}>
                Cancelar
              </button>
            )}
          </div>
        </div>

        {/* ── Hero ── */}
        <div className="char-detail-hero">
          <div className="char-detail-portrait">
            {template.portrait_url ? (
              <img src={template.portrait_url} alt={template.name} />
            ) : (
              <span className="char-detail-initials">
                {getInitials(attrs.name || template.name)}
              </span>
            )}
          </div>
          <div className="char-detail-meta">
            <h1 className="char-detail-name">{template.name}</h1>
            {(attrs.class_name || attrs.race) && (
              <p className="char-detail-subtitle">
                {[attrs.class_name, attrs.race].filter(Boolean).join(' · ')}
              </p>
            )}
            {attrs.alignment && (
              <p className="char-detail-alignment">{attrs.alignment}</p>
            )}
            {attrs.background && (
              <p className="char-detail-background">Antecedente: {attrs.background}</p>
            )}
          </div>
        </div>

        {/* ── Atributos por grupo ── */}
        {groups.map(([group, groupLabel]) => {
          const keys = Object.keys(attrs).filter(k => {
            // Basic group keys
            if (group === 'basic') return ['name','race','class_name','level','background','alignment'].includes(k);
            if (group === 'ability_scores') return ['strength','dexterity','constitution','intelligence','wisdom','charisma'].includes(k);
            if (group === 'combat') return ['max_hit_points','armor_class','speed','proficiency_bonus'].includes(k);
            return false;
          });
          if (keys.length === 0) return null;

          const isAbility = group === 'ability_scores';
          const isCombat  = group === 'combat';

          return (
            <div key={group} className="char-detail-section">
              <div className="char-detail-section-title">{groupLabel}</div>
              {(isAbility || isCombat) ? (
                <div className={`char-stats-grid ${isAbility ? 'six-col' : 'four-col'}`}>
                  {keys.map(k => (
                    <StatBox key={k} label={k.replace(/_/g, ' ')} value={attrs[k]} />
                  ))}
                </div>
              ) : (
                <div className="char-info-grid">
                  {keys.map(k => (
                    <div key={k} className="char-info-item">
                      <div className="char-info-label">{k.replace(/_/g, ' ')}</div>
                      <div className="char-info-value">{attrs[k] ?? '—'}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {/* ── Backstory & Notes ── */}
        {(template.backstory || template.notes) && (
          <div className="char-detail-section">
            <div className="char-detail-section-title">História & Anotações</div>
            {template.backstory && (
              <div className="char-text-block">
                <div className="char-text-label">Backstory</div>
                <p className="char-text-content">{template.backstory}</p>
              </div>
            )}
            {template.notes && (
              <div className="char-text-block" style={{ marginTop: '1rem' }}>
                <div className="char-text-label">Anotações</div>
                <p className="char-text-content">{template.notes}</p>
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}
