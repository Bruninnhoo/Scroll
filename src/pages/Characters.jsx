import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { useToast } from '../contexts/ToastContext';
import { characterTemplatesApi } from '../api/characterTemplates';

function getLevelLabel(attrs) {
  const level = attrs?.level;
  return level ? `Nível ${level}` : null;
}

function getClassRace(attrs) {
  const parts = [attrs?.class_name, attrs?.race].filter(Boolean);
  return parts.join(' · ') || null;
}

function getInitials(name) {
  if (!name) return '?';
  return name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
}

export function Characters() {
  const toast = useToast();
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    characterTemplatesApi.list()
      .then(res => setTemplates(res.data))
      .catch(() => toast.error('Erro', 'Não foi possível carregar suas fichas.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="chars-page">
      <Navbar />

      <div className="container">

        <div className="chars-header">
          <div>
            <p className="chars-overline">Forja de Heróis</p>
            <h1 className="chars-title">Minhas Fichas</h1>
          </div>
          <Link to="/characters/new" className="btn btn-primary">
            ᛟ Nova Ficha
          </Link>
        </div>

        {loading ? (
          <div className="chars-grid">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="char-card-skeleton">
                <div className="skeleton-portrait" />
                <div className="char-card-body">
                  <div className="skeleton-line skeleton-line-lg" />
                  <div className="skeleton-line skeleton-line-sm" />
                  <div className="skeleton-line skeleton-line-xs" />
                </div>
              </div>
            ))}
          </div>
        ) : templates.length === 0 ? (
          <div className="chars-empty">
            <div className="chars-empty-rune">ᚹ</div>
            <p className="chars-empty-title">Nenhuma ficha criada ainda</p>
            <p className="chars-empty-desc">
              Forje seu primeiro herói e comece sua saga.
            </p>
            <Link to="/characters/new" className="btn btn-primary" style={{ marginTop: '1.5rem' }}>
              Criar Primeira Ficha
            </Link>
          </div>
        ) : (
          <div className="chars-grid">
            {templates.map(t => (
              <Link to={`/characters/${t.id}`} key={t.id} className="char-card">
                <div className="char-card-portrait">
                  {t.portrait_url ? (
                    <img src={t.portrait_url} alt={t.name} />
                  ) : (
                    <span className="char-card-initials">
                      {getInitials(t.attribute_values?.name || t.name)}
                    </span>
                  )}
                </div>
                <div className="char-card-body">
                  <div className="char-card-name">{t.name}</div>
                  {getClassRace(t.attribute_values) && (
                    <div className="char-card-class">{getClassRace(t.attribute_values)}</div>
                  )}
                  {getLevelLabel(t.attribute_values) && (
                    <div className="char-card-level">{getLevelLabel(t.attribute_values)}</div>
                  )}
                </div>
                <div className="char-card-arrow">→</div>
              </Link>
            ))}
          </div>
        )}

      </div>
    </div>
  );
}
