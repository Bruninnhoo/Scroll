// Transcrição de docs/07 §4 (seed_system.rake + spell_schema.rake). Idempotente por slug.
import { Prisma, PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

const RACES = [
  'Humano', 'Elfo', 'Elfo do Bosque', 'Anão da Montanha', 'Anão das Colinas',
  'Halfling Pés-Leves', 'Halfling Robusto', 'Gnomo das Rochas', 'Gnomo das Florestas',
  'Meio-Elfo', 'Meio-Ogro', 'Tiefling', 'Draconato',
]
const CLASSES = [
  'Bárbaro', 'Bardo', 'Clérigo', 'Druida', 'Feiticeiro', 'Guerreiro',
  'Ladino', 'Mago', 'Monge', 'Paladino', 'Patrulheiro', 'Bruxo',
]
const BACKGROUNDS = [
  'Acólito', 'Charlatão', 'Criminal', 'Entertainer', 'Herói do Povo', 'Nobre',
  'Forasteiro', 'Sábio', 'Marinheiro', 'Soldado', 'Orfão',
]
const ALIGNMENTS = [
  'Leal e Bom', 'Neutro e Bom', 'Caótico e Bom', 'Leal e Neutro', 'Neutro',
  'Caótico e Neutro', 'Leal e Mau', 'Neutro e Mau', 'Caótico e Mau',
]
const ABILITIES: [string, string][] = [
  ['strength', 'Força'], ['dexterity', 'Destreza'], ['constitution', 'Constituição'],
  ['intelligence', 'Inteligência'], ['wisdom', 'Sabedoria'], ['charisma', 'Carisma'],
]

type AttrSeed = {
  key: string
  label: string
  group: string
  inputType: string
  required?: boolean
  behavior?: string
  min?: number
  max?: number
  defaultValue?: unknown
  rollable?: boolean
  options?: string[]
}

const ATTRIBUTE_DEFINITIONS: AttrSeed[] = [
  { key: 'name', label: 'Nome', group: 'basic', inputType: 'string', required: true },
  { key: 'race', label: 'Raça', group: 'basic', inputType: 'string', required: true, behavior: 'select', options: RACES },
  { key: 'class_name', label: 'Classe', group: 'basic', inputType: 'string', required: true, behavior: 'combobox', options: CLASSES },
  { key: 'level', label: 'Nível', group: 'basic', inputType: 'integer', required: true, min: 1, max: 20, defaultValue: 1 },
  { key: 'background', label: 'Antecedente', group: 'basic', inputType: 'string', behavior: 'combobox', options: BACKGROUNDS },
  { key: 'alignment', label: 'Alinhamento', group: 'basic', inputType: 'string', behavior: 'select', options: ALIGNMENTS },
  ...ABILITIES.map(([key, label]) => ({
    key, label, group: 'ability_scores', inputType: 'integer', required: true, min: 8, max: 20, rollable: true,
  })),
  { key: 'max_hit_points', label: 'PV Máximo', group: 'combat', inputType: 'integer', required: true, rollable: true },
  { key: 'armor_class', label: 'Classe de Armadura', group: 'combat', inputType: 'integer', required: true },
  { key: 'speed', label: 'Deslocamento (m)', group: 'combat', inputType: 'integer', defaultValue: 9 },
  { key: 'proficiency_bonus', label: 'Bônus de Proficiência', group: 'combat', inputType: 'integer' },
]

const ITEM_SCHEMA = [
  { key: 'damage', label: 'Dano', inputType: 'string', category: 'weapon' },
  { key: 'damage_type', label: 'Tipo de Dano', inputType: 'string', category: 'weapon' },
  { key: 'weapon_range', label: 'Alcance', inputType: 'string', category: 'weapon' },
  { key: 'properties', label: 'Propriedades', inputType: 'array', category: 'weapon' },
  { key: 'armor_class', label: 'Classe de Armadura', inputType: 'integer', category: 'armor' },
  { key: 'strength_required', label: 'For mínima', inputType: 'integer', category: 'armor' },
  { key: 'stealth_disadvantage', label: 'Desvantagem Stealth', inputType: 'boolean', category: 'armor' },
  { key: 'weight', label: 'Peso (lb)', inputType: 'float', category: 'misc' },
  { key: 'cost', label: 'Custo (po)', inputType: 'string', category: 'misc' },
  { key: 'rarity', label: 'Raridade', inputType: 'string', category: 'misc' },
  { key: 'requires_attunement', label: 'Sintonia', inputType: 'boolean', category: 'misc' },
  { key: 'attunement_notes', label: 'Notas de Sintonia', inputType: 'string', category: 'misc' },
].map((f) => ({ ...f, required: false }))

const CREATURE_SCHEMA = [
  { key: 'hit_points', label: 'Pontos de Vida', inputType: 'integer', required: true, min: 1 },
  { key: 'armor_class', label: 'Classe de Armadura', inputType: 'integer', required: true, min: 1 },
  { key: 'speed', label: 'Deslocamento (m)', inputType: 'integer', required: false, defaultValue: 9 },
  { key: 'challenge_rating', label: 'Nível de Desafio', inputType: 'string', required: false },
  { key: 'proficiency_bonus', label: 'Bônus de Proficiência', inputType: 'integer', required: false },
  ...ABILITIES.map(([key, label]) => ({
    key, label, inputType: 'integer', required: true, min: 1, max: 30,
  })),
]

const SPELL_SCHEMA = [
  { key: 'spell_level', label: 'Nível da Magia', inputType: 'integer', group: 'header', required: true, min: 0, max: 9, hint: '0 = Truque, 1-9 = Nível' },
  { key: 'school', label: 'Escola de Magia', inputType: 'select', group: 'header', required: true, options: ['Abjuração', 'Conjuração', 'Adivinhação', 'Encantamento', 'Evocação', 'Ilusão', 'Necromancia', 'Transmutação'] },
  { key: 'ritual', label: 'Ritual', inputType: 'boolean', group: 'header', required: false, defaultValue: false },
  { key: 'casting_time', label: 'Tempo de Conjuração', inputType: 'string', group: 'casting', required: true, hint: 'Ex: 1 ação, 1 reação, 1 minuto, 10 minutos, 1 hora' },
  { key: 'reaction_trigger', label: 'Gatilho da Reação', inputType: 'string', group: 'casting', required: false, hint: "Preencher apenas se o tempo de conjuração for '1 reação'" },
  { key: 'range', label: 'Alcance', inputType: 'string', group: 'casting', required: true, hint: 'Ex: Pessoal, Toque, 9 metros, 36 metros, Ilimitado' },
  { key: 'component_verbal', label: 'Verbal (V)', inputType: 'boolean', group: 'components', required: false, defaultValue: false },
  { key: 'component_somatic', label: 'Somático (S)', inputType: 'boolean', group: 'components', required: false, defaultValue: false },
  { key: 'component_material', label: 'Material (M)', inputType: 'boolean', group: 'components', required: false, defaultValue: false },
  { key: 'material_description', label: 'Descrição do Material', inputType: 'string', group: 'components', required: false, hint: 'Ex: uma bolinha de guano de morcego e enxofre' },
  { key: 'material_cost', label: 'Custo do Material', inputType: 'integer', group: 'components', required: false, hint: 'Em peças de ouro, se o material tiver custo' },
  { key: 'material_consumed', label: 'Material Consumido', inputType: 'boolean', group: 'components', required: false, defaultValue: false },
  { key: 'duration', label: 'Duração', inputType: 'string', group: 'duration', required: true, hint: 'Ex: Instantânea, 1 minuto, 1 hora, 8 horas, Até ser dissipada' },
  { key: 'concentration', label: 'Concentração', inputType: 'boolean', group: 'duration', required: false, defaultValue: false },
  { key: 'save_attribute', label: 'Teste de Resistência', inputType: 'select', group: 'mechanics', required: false, options: ABILITIES.map(([, label]) => label) },
  { key: 'damage', label: 'Dano', inputType: 'string', group: 'mechanics', required: false, hint: 'Ex: 8d6, 2d10, 1d12' },
  { key: 'damage_type', label: 'Tipo de Dano', inputType: 'string', group: 'mechanics', required: false, hint: 'Ex: fogo, necrótico, radiante' },
  { key: 'healing', label: 'Cura', inputType: 'string', group: 'mechanics', required: false, hint: 'Ex: 2d4+2' },
  { key: 'area_shape', label: 'Forma da Área', inputType: 'select', group: 'mechanics', required: false, options: ['Esfera', 'Cone', 'Cubo', 'Linha', 'Cilindro'] },
  { key: 'area_size', label: 'Tamanho da Área', inputType: 'string', group: 'mechanics', required: false, hint: 'Ex: 6 metros de raio, 18 metros de cone' },
  { key: 'half_on_save', label: 'Metade do Dano no Sucesso', inputType: 'boolean', group: 'mechanics', required: false, defaultValue: false },
  { key: 'higher_levels', label: 'Em Níveis Superiores', inputType: 'text', group: 'scaling', required: false, hint: 'O que muda quando conjurada em nível mais alto' },
  { key: 'classes', label: 'Classes', inputType: 'multi_select', group: 'access', required: false, options: ['Bardo', 'Bruxo', 'Clérigo', 'Druida', 'Feiticeiro', 'Mago', 'Paladino', 'Patrulheiro'] },
]

// dnd-2024 é o único com creatureSchema; spellSchema vai no primeiro sistema D&D (docs/07 §4).
const SYSTEMS = [
  { slug: 'dnd-5e', name: 'Dungeons & Dragons 5e', creatureSchema: [], spellSchema: SPELL_SCHEMA },
  { slug: 'dnd-2024', name: 'D&D 2024', creatureSchema: CREATURE_SCHEMA, spellSchema: [] },
]

async function main() {
  for (const sys of SYSTEMS) {
    const data = {
      name: sys.name,
      itemSchema: ITEM_SCHEMA,
      creatureSchema: sys.creatureSchema,
      spellSchema: sys.spellSchema,
    }
    const system = await prisma.rpgSystem.upsert({
      where: { slug: sys.slug },
      update: data,
      create: { slug: sys.slug, ...data },
    })

    for (const [position, attr] of ATTRIBUTE_DEFINITIONS.entries()) {
      const { key, defaultValue, ...rest } = attr
      const row = {
        ...rest,
        position,
        defaultValue: (defaultValue ?? Prisma.DbNull) as Prisma.InputJsonValue,
      }
      await prisma.attributeDefinition.upsert({
        where: { systemId_key: { systemId: system.id, key } },
        update: row,
        create: { systemId: system.id, key, ...row },
      })
    }
    console.log(`seed: ${sys.slug} (${ATTRIBUTE_DEFINITIONS.length} atributos)`)
  }
}

main()
  .finally(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
