export type ElementType = "fire" | "lightning" | "frost";
export type SpellId = ElementType;
export type FusionId = "plasma_storm" | "thermal_shatter" | "cryo_conduit";

export type GearSlot = "helmet" | "cape" | "gloves" | "boots" | "staff";
export type Rarity = "common" | "magic" | "rare" | "legendary";

export type HelmetStyle = "wizard_hat" | "knight_helm" | "shadow_hood" | "royal_crown";
export type GlovesStyle = "mage_cuffs" | "steel_gauntlets";
export type BootsStyle = "leather_boots" | "plated_boots";
export type CapeStyle = "flowing_cape" | "royal_mantle";
export type StaffStyle = "arcane_staff" | "crystal_spire" | "runic_crook";

export type GearVisualStyle = HelmetStyle | GlovesStyle | BootsStyle | CapeStyle | StaffStyle;

export type ColorThemeId =
  | "sapphire"
  | "crimson"
  | "emerald"
  | "amethyst"
  | "obsidian"
  | "gold"
  | "steel"
  | "leather";

export interface ColorThemePalette {
  main: number;
  accent: number;
  trim: number;
  cape: number;
  plume: number;
  orb: number;
}

export const COLOR_THEMES: Record<ColorThemeId, ColorThemePalette> = {
  sapphire: { main: 0x1f4fd6, accent: 0x132a6e, trim: 0xe8b93c, cape: 0x1f4fd6, plume: 0xe8b93c, orb: 0x38bdf8 },
  crimson: { main: 0xa81f2b, accent: 0x69121b, trim: 0xe8b93c, cape: 0xa81f2b, plume: 0xfacc15, orb: 0xff5a36 },
  emerald: { main: 0x168a5c, accent: 0x0c5236, trim: 0xf0c243, cape: 0x168a5c, plume: 0xf0c243, orb: 0x34d399 },
  amethyst: { main: 0x6d28d9, accent: 0x43188c, trim: 0xf4c44e, cape: 0x6d28d9, plume: 0xf472b6, orb: 0xc084fc },
  obsidian: { main: 0x262933, accent: 0x14161c, trim: 0xd97706, cape: 0x1f222b, plume: 0xef4444, orb: 0xfb923c },
  gold: { main: 0xc9961f, accent: 0x8a6110, trim: 0xfef08a, cape: 0x991b1b, plume: 0xfef08a, orb: 0xfde047 },
  steel: { main: 0x3b414d, accent: 0x5a6374, trim: 0xe5b53a, cape: 0xa81f2b, plume: 0xa81f2b, orb: 0x93c5fd },
  leather: { main: 0x6e472b, accent: 0x472d1b, trim: 0xc9a255, cape: 0x523929, plume: 0xc9a255, orb: 0x7dd3fc },
};

export type PerkKey =
  | "spellPower"
  | "maxHp"
  | "critChance"
  | "cooldownReduction"
  | "moveSpeed"
  | "fusionDamage"
  | "areaSize"
  | "lifeOnKill";

export type LegendaryPerkId =
  | "plasma_double"
  | "fusion_kill_cdr"
  | "shatter_burn"
  | "conduit_chain"
  | "dodge_fire_nova"
  | "frost_triple";

export interface GearPerk {
  key: PerkKey;
  label: string;
  value: number;
  isPercent: boolean;
}

export interface LegendaryPerk {
  id: LegendaryPerkId;
  name: string;
  description: string;
}

export interface GearItem {
  id: string;
  name: string;
  slot: GearSlot;
  rarity: Rarity;
  tier: number;
  baseStatKey: "spellPower" | "maxHp";
  baseStatValue: number;
  perks: GearPerk[];
  legendary?: LegendaryPerk;
  salvageValue: number;
  visualStyle?: GearVisualStyle;
  colorTheme?: ColorThemeId;
}

export interface PlayerStats {
  spellPower: number;
  maxHp: number;
  critChance: number;
  cooldownReduction: number;
  moveSpeed: number;
  fusionDamage: number;
  areaSize: number;
  lifeOnKill: number;
  legendaries: Set<LegendaryPerkId>;
}

export interface SaveData {
  version: number;
  highestTier: number;
  selectedTier: number;
  arcaneDust: number;
  totalKills: number;
  bossesSlain: number;
  muted: boolean;
  equipped: Record<GearSlot, GearItem | null>;
  bag: GearItem[];
}

export interface LootDropInfo {
  id: string;
  item: GearItem;
  screenX: number;
  screenY: number;
  distance: number;
}

export interface HudSnapshot {
  state: "title" | "playing" | "victory" | "defeat";
  tier: number;
  highestTier: number;
  wave: number;
  totalWaves: number;
  enemiesRemaining: number;
  hp: number;
  maxHp: number;
  arcaneDust: number;
  runTime: number;
  boss: {
    name: string;
    hp: number;
    maxHp: number;
  } | null;
  cooldowns: {
    fire: number;
    fireMax: number;
    lightning: number;
    lightningMax: number;
    frost: number;
    frostMax: number;
    dodge: number;
    dodgeMax: number;
    fusion: number;
    fusionMax: number;
  };
  primed: {
    element: ElementType;
    remaining: number;
    duration: number;
  } | null;
  buddyPrimed: {
    element: ElementType;
    remaining: number;
    duration: number;
  } | null;
  nearbyLoot: LootDropInfo | null;
  visibleLootLabels: LootDropInfo[];
  gamepadConnected: boolean;
  bagCount: number;
}

export const RARITY_COLORS: Record<Rarity, { hex: string; num: number; label: string }> = {
  common: { hex: "#e5e7eb", num: 0xe5e7eb, label: "Common" },
  magic: { hex: "#4da6ff", num: 0x3b82f6, label: "Magic" },
  rare: { hex: "#facc15", num: 0xfacc15, label: "Rare" },
  legendary: { hex: "#ff8c1a", num: 0xff8c1a, label: "Legendary" },
};

export const ELEMENT_COLORS: Record<ElementType, { hex: string; num: number; label: string }> = {
  fire: { hex: "#ff6b1a", num: 0xff6b1a, label: "FIRE" },
  lightning: { hex: "#38bdf8", num: 0x38bdf8, label: "LIGHTNING" },
  frost: { hex: "#67e8f9", num: 0x67e8f9, label: "FROST" },
};

export const FUSION_INFO: Record<FusionId, { name: string; subtitle: string; color: string }> = {
  plasma_storm: {
    name: "PLASMA STORM!",
    subtitle: "Fire + Lightning",
    color: "#fb923c",
  },
  thermal_shatter: {
    name: "THERMAL SHATTER!",
    subtitle: "Fire + Frost",
    color: "#f472b6",
  },
  cryo_conduit: {
    name: "CRYO CONDUIT!",
    subtitle: "Lightning + Frost",
    color: "#38bdf8",
  },
};

export function getFusionForPair(a: ElementType, b: ElementType): FusionId | null {
  if (a === b) return null;
  const pair = [a, b].sort().join("+");
  if (pair === "fire+lightning") return "plasma_storm";
  if (pair === "fire+frost") return "thermal_shatter";
  if (pair === "frost+lightning") return "cryo_conduit";
  return null;
}
