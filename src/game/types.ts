export type ElementType = "fire" | "lightning" | "frost";
export type SpellId = ElementType;
export type FusionId = "plasma_storm" | "thermal_shatter" | "cryo_conduit";

export type GearSlot = "staff" | "robe" | "ring" | "amulet";
export type Rarity = "common" | "magic" | "rare" | "legendary";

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
