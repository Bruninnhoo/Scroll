import { useState, useEffect, useRef } from 'react';

const DICE_TYPES = [4, 6, 8, 10, 12, 20, 100];

const PRESETS = [
  { label: '4d6 − Menor', count: 4, sides: 6, dropLowest: true,  hint: 'Padrão D&D' },
  { label: '3d6',          count: 3, sides: 6, dropLowest: false, hint: 'Clássico' },
  { label: '1d20',         count: 1, sides: 20, dropLowest: false, hint: '' },
];

function rollDie(sides) {
  return Math.floor(Math.random() * sides) + 1;
}

function DieFace({ value, isDropped, isSettled, isRolling }) {
  return (
    <div className={[
      'die-face',
      isRolling  ? 'die-rolling'  : '',
      isDropped  ? 'die-dropped'  : '',
      isSettled  ? 'die-settled'  : '',
    ].join(' ')}>
      {value}
    </div>
  );
}

/**
 * DiceRoller — componente reutilizável.
 *
 * Props:
 *   open         {boolean}
 *   label        {string}   — contexto exibido no header ("Rolando para Força")
 *   defaultSides {number}   — d? pré-selecionado (default: 6)
 *   defaultCount {number}   — quantidade pré-selecionada (default: 1)
 *   defaultDrop  {boolean}  — drop lowest pré-marcado (default: false)
 *   onUse        {(n) => void} — chamado com o total quando usuário aceita
 *   onClose      {() => void}
 */
export function DiceRoller({
  open,
  label,
  defaultSides = 6,
  defaultCount = 1,
  defaultDrop  = false,
  onUse,
  onClose,
}) {
  const [sides,      setSides]      = useState(defaultSides);
  const [count,      setCount]      = useState(defaultCount);
  const [dropLowest, setDropLowest] = useState(defaultDrop);
  const [results,    setResults]    = useState([]);
  const [rolling,    setRolling]    = useState(false);
  const [settled,    setSettled]    = useState(false);
  const intervalRef = useRef(null);

  // Restore last config on open, fall back to props
  useEffect(() => {
    if (open) {
      try {
        const saved = JSON.parse(localStorage.getItem('scrollforge_dice_prefs'));
        setSides(saved?.sides      ?? defaultSides);
        setCount(saved?.count      ?? defaultCount);
        setDropLowest(saved?.dropLowest ?? defaultDrop);
      } catch {
        setSides(defaultSides);
        setCount(defaultCount);
        setDropLowest(defaultDrop);
      }
      setResults([]);
      setSettled(false);
    }
  }, [open]);

  // Cleanup on unmount
  useEffect(() => () => clearInterval(intervalRef.current), []);

  if (!open) return null;

  const applyPreset = ({ sides: s, count: c, dropLowest: d }) => {
    setSides(s);
    setCount(c);
    setDropLowest(d);
    setResults([]);
    setSettled(false);
  };

  const handleRoll = () => {
    if (rolling) return;
    clearInterval(intervalRef.current);
    setRolling(true);
    setSettled(false);

    let tick = 0;
    const TICKS = 14;
    intervalRef.current = setInterval(() => {
      setResults(Array.from({ length: count }, () => rollDie(sides)));
      tick++;
      if (tick >= TICKS) {
        clearInterval(intervalRef.current);
        setRolling(false);
        setSettled(true);
        localStorage.setItem('scrollforge_dice_prefs', JSON.stringify({ sides, count, dropLowest }));
      }
    }, 65);
  };

  // Identify which die to drop (first occurrence of minimum)
  const minVal      = Math.min(...results);
  const droppedIdx  = dropLowest && results.length > 1
    ? results.indexOf(minVal)
    : -1;
  const activeSum   = results
    .filter((_, i) => i !== droppedIdx)
    .reduce((a, b) => a + b, 0);

  const handleBackdrop = (e) => {
    if (e.target === e.currentTarget) onClose();
  };

  return (
    <div className="dice-overlay" onMouseDown={handleBackdrop}>
      <div className="dice-modal">

        {/* ── Header ── */}
        <div className="dice-header">
          <div className="dice-title">
            <span className="dice-rune">⚄</span>
            {label ? `Rolando: ${label}` : 'Lançar Dados'}
          </div>
          <button className="dice-close-btn" onClick={onClose} aria-label="Fechar">✕</button>
        </div>

        {/* ── Predefinições ── */}
        <div className="dice-section-label">Predefinições</div>
        <div className="dice-presets">
          {PRESETS.map(p => (
            <button
              key={p.label}
              className={`dice-preset-btn ${sides === p.sides && count === p.count && dropLowest === p.dropLowest ? 'active' : ''}`}
              onClick={() => applyPreset(p)}
            >
              <span className="dice-preset-name">{p.label}</span>
              {p.hint && <span className="dice-preset-hint">{p.hint}</span>}
            </button>
          ))}
        </div>

        {/* ── Tipo de dado ── */}
        <div className="dice-section-label">Tipo de Dado</div>
        <div className="dice-type-row">
          {DICE_TYPES.map(d => (
            <button
              key={d}
              className={`dice-type-btn ${sides === d ? 'active' : ''}`}
              onClick={() => { setSides(d); setResults([]); setSettled(false); }}
            >
              d{d}
            </button>
          ))}
        </div>

        {/* ── Quantidade ── */}
        <div className="dice-controls-row">
          <div>
            <div className="dice-section-label">Quantidade</div>
            <div className="dice-count-row">
              {[1,2,3,4,5,6].map(n => (
                <button
                  key={n}
                  className={`dice-count-btn ${count === n ? 'active' : ''}`}
                  onClick={() => { setCount(n); setResults([]); setSettled(false); }}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          {count > 1 && (
            <label className="dice-drop-label">
              <input
                type="checkbox"
                checked={dropLowest}
                onChange={e => { setDropLowest(e.target.checked); setResults([]); setSettled(false); }}
              />
              <span>Descartar o menor</span>
            </label>
          )}
        </div>

        {/* ── Botão rolar ── */}
        <button
          className={`dice-roll-btn ${rolling ? 'rolling' : ''}`}
          onClick={handleRoll}
          disabled={rolling}
        >
          {rolling ? 'Rolando...' : `Rolar ${count}d${sides}${dropLowest ? ' − menor' : ''}`}
        </button>

        {/* ── Faces dos dados ── */}
        {results.length > 0 && (
          <div className="dice-result-area">
            <div className="dice-faces">
              {results.map((r, i) => (
                <DieFace
                  key={i}
                  value={r}
                  isRolling={rolling}
                  isDropped={i === droppedIdx}
                  isSettled={settled}
                />
              ))}
            </div>

            {settled && results.length > 1 && (
              <div className="dice-total-row">
                <span className="dice-total-label">
                  {dropLowest ? 'Total (sem o menor)' : 'Total'}
                </span>
                <span className="dice-total-value">{activeSum}</span>
              </div>
            )}
          </div>
        )}

        {/* ── Usar resultado ── */}
        {settled && onUse && (
          <button
            className="btn btn-primary btn-full"
            style={{ marginTop: '0.75rem' }}
            onClick={() => { onUse(activeSum); onClose(); }}
          >
            Usar {activeSum}
          </button>
        )}

      </div>
    </div>
  );
}
