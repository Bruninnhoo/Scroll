import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { templatesApi } from "../api/endpoints";
import { errorMessage } from "../api/client";
import { initials } from "../components/characters/initials";
import type { AttributeDefinition } from "@scrollforge/shared";
import type { CharacterTemplate } from "../api/types";
import {
  IconArrowRight,
  IconHeart,
  IconPlus,
  IconSheet,
  IconShield,
} from "../components/Icons";
import { useRpgSystems } from "../hooks/useRpgSystems";

const filled = (v: unknown) => v !== undefined && v !== null && v !== "";

/**
 * Linha de identidade lida das definições do sistema (doc 05 §1.3): os três primeiros campos
 * básicos preenchidos, ex.: "Elfo · Mago · Nível 1". Números levam o rótulo para fazer sentido.
 */
function identity(t: CharacterTemplate, defs: AttributeDefinition[]) {
  return defs
    .filter(
      (d) =>
        d.group === "basic" &&
        d.key !== "name" &&
        filled(t.attributeValues[d.key]),
    )
    .slice(0, 3)
    .map((d) =>
      d.inputType === "integer"
        ? `${d.label} ${t.attributeValues[d.key]}`
        : String(t.attributeValues[d.key]),
    )
    .join(" · ");
}

export function Characters() {
  const {
    data: templates,
    isPending,
    error,
  } = useQuery({ queryKey: ["templates"], queryFn: templatesApi.list });
  const { data: systems } = useRpgSystems();
  const defsOf = (t: CharacterTemplate) =>
    [
      ...(systems?.find((s) => s.id === t.systemId)?.attributeDefinitions ??
        []),
    ].sort((a, b) => a.position - b.position);

  return (
    <div className="chars-page">
      <div className="container">
        <div className="chars-header">
          <h1 className="chars-title">Fichas</h1>
          <Link to="/characters/new" className="btn btn-primary">
            <IconPlus /> Nova ficha
          </Link>
        </div>

        {error && (
          <div className="auth-error" style={{ marginBottom: "1.5rem" }}>
            Não foi possível carregar suas fichas. {errorMessage(error)}
          </div>
        )}

        {isPending ? (
          <div className="chars-grid">
            {Array.from({ length: 6 }, (_, i) => (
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
        ) : !templates?.length ? (
          !error && (
            <div className="chars-empty">
              <div className="chars-empty-rune">
                <IconSheet />
              </div>
              <p className="chars-empty-title">Nenhum personagem ainda</p>
              <p className="chars-empty-desc">
                Escolha o sistema, role os atributos e a ficha fica pronta para
                levar a uma mesa.
              </p>
              <div className="chars-empty-actions">
                <Link to="/characters/new" className="btn btn-primary">
                  Criar ficha
                </Link>
              </div>
            </div>
          )
        ) : (
          <div className="chars-grid">
            {templates.map((t) => {
              const v = t.attributeValues;
              const line = identity(t, defsOf(t));
              return (
                <Link
                  to={`/characters/${t.id}`}
                  key={t.id}
                  className="char-card"
                >
                  <div className="char-card-portrait">
                    {t.portraitUrl ? (
                      <img src={t.portraitUrl} alt={t.name} />
                    ) : (
                      <span className="char-card-initials">
                        {initials(t.name)}
                      </span>
                    )}
                  </div>
                  <div className="char-card-body">
                    <div className="char-card-name">{t.name}</div>
                    {line && <div className="char-card-class">{line}</div>}
                    <div className="char-card-meta">
                      {t.systemName && (
                        <span className="char-card-system">{t.systemName}</span>
                      )}
                      {filled(v.max_hit_points) && (
                        <span title="PV máximo">
                          <IconHeart /> {String(v.max_hit_points)}
                        </span>
                      )}
                      {filled(v.armor_class) && (
                        <span title="Classe de armadura">
                          <IconShield /> {String(v.armor_class)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="char-card-arrow">
                    <IconArrowRight />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
