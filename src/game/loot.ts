import {
  GearItem,
  GearPerk,
  GearSlot,
  LegendaryPerk,
  LegendaryPerkId,
  PerkKey,
  PlayerStats,
  Rarity,
  SaveData,
} from "./types";

const SAVE_KEY = "cryptfall_arpg_save_v1";

export const GEAR_SLOTS: GearSlot[] = ["staff", "robe", "ring", "amulet"];

const SLOT_LABELS: Record<GearSlot, string> = {
  staff: "Staff",
  robe: "Robe",
  ring: "Ring",
  amulet: "Amulet",
};

const PREFIXES: Record<Rarity, string[]> = {
  common: ["Worn", "Ironbound", "Cracked", "Crypt", "Weathered"],
  magic: ["Arcane", "Runic", "Glimmering", "Charged", "Frostwoven"],
  rare: ["Dread", "Stormforged", "Emberheart", "Soulbound", "Cataclysm"],
  legendary: ["Mythic", "Astral", "Oblivion", "Sovereign", "Eternal"],
};

const SLOT_NOUNS: Record<GearSlot, string[]> = {
  staff: ["Staff", "Spire", "Rod", "Scepter", "Crook"],
  robe: ["Robe", "Vestments", "Shroud", "Mantle", "Raiment"],
  ring: ["Band", "Signet", "Loop", "Coil", "Ring"],
  amulet: ["Talisman", "Pendant", "Amulet", "Charm", "Relic"],
};

const LEGENDARY_PERKS: LegendaryPerk[] = [
  {
    id: "plasma_double",
    name: "Twin Tempest",
    description: "Plasma Storm blasts twice",
  },
  {
    id: "fusion_kill_cdr",
    name: "Arcane Overclock",
    description: "Fused spells reduce all cooldowns by 35% on kill",
  },
  {
    id: "shatter_burn",
    name: "Cinderwake",
    description: "Thermal Shatter leaves burning ground",
  },
  {
    id: "conduit_chain",
    name: "Stormcaller's Reach",
    description: "Cryo Conduit chains lightning to outside targets",
  },
  {
    id: "dodge_fire_nova",
    name: "Blazing Step",
    description: "Dodge Roll leaves a Fireball nova behind",
  },
  {
    id: "frost_triple",
    name: "Glacial Volley",
    description: "Frost Lance splits into 3 piercing shards",
  },
];

interface PerkDef {
  key: PerkKey;
  label: string;
  isPercent: boolean;
  min: number;
  max: number;
  tierScale: number;
}

const PERK_POOL: PerkDef[] = [
  { key: "spellPower", label: "Spell Power", isPercent: false, min: 4, max: 10, tierScale: 3.2 },
  { key: "maxHp", label: "Max HP", isPercent: false, min: 14, max: 30, tierScale: 10 },
  { key: "critChance", label: "Crit Chance", isPercent: true, min: 3, max: 8, tierScale: 0.7 },
  { key: "cooldownReduction", label: "Cooldown Reduction", isPercent: true, min: 3, max: 8, tierScale: 0.6 },
  { key: "moveSpeed", label: "Move Speed", isPercent: true, min: 4, max: 10, tierScale: 0.5 },
  { key: "fusionDamage", label: "Fusion Damage", isPercent: true, min: 8, max: 18, tierScale: 2.2 },
  { key: "areaSize", label: "Area Size", isPercent: true, min: 5, max: 12, tierScale: 0.8 },
  { key: "lifeOnKill", label: "Life on Kill", isPercent: false, min: 4, max: 10, tierScale: 2.4 },
];

function randInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function rollRarity(tier: number, isBoss: boolean): Rarity {
  const tierBonus = Math.min(0.28, (tier - 1) * 0.045);
  const r = Math.random();
  if (isBoss) {
    const legChance = Math.min(0.55, 0.24 + tierBonus);
    const rareChance = 0.45;
    if (r < legChance) return "legendary";
    if (r < legChance + rareChance) return "rare";
    return "magic";
  } else {
    const legChance = Math.min(0.22, 0.04 + tierBonus * 0.55);
    const rareChance = Math.min(0.38, 0.16 + tierBonus * 0.7);
    const magicChance = 0.42;
    if (r < legChance) return "legendary";
    if (r < legChance + rareChance) return "rare";
    if (r < legChance + rareChance + magicChance) return "magic";
    return "common";
  }
}

export function generateGearItem(tier: number, opts?: { slot?: GearSlot; rarity?: Rarity; isBoss?: boolean }): GearItem {
  const slot = opts?.slot ?? pick(GEAR_SLOTS);
  const rarity = opts?.rarity ?? rollRarity(tier, Boolean(opts?.isBoss));

  const rarityMult: Record<Rarity, number> = {
    common: 1.0,
    magic: 1.22,
    rare: 1.48,
    legendary: 1.8,
  };

  const baseStatKey: "spellPower" | "maxHp" = slot === "robe" || slot === "amulet" ? "maxHp" : "spellPower";
  const rawBase =
    baseStatKey === "spellPower"
      ? (10 + tier * 5.5) * rarityMult[rarity]
      : (30 + tier * 16) * rarityMult[rarity];
  const baseStatValue = Math.max(5, Math.round(rawBase * (0.9 + Math.random() * 0.22)));

  let perkCount = 0;
  if (rarity === "magic") perkCount = randInt(1, 2);
  else if (rarity === "rare") perkCount = randInt(3, 4);
  else if (rarity === "legendary") perkCount = 4;

  const available = [...PERK_POOL];
  const perks: GearPerk[] = [];
  for (let i = 0; i < perkCount && available.length > 0; i++) {
    const idx = Math.floor(Math.random() * available.length);
    const def = available.splice(idx, 1)[0];
    const scaledMin = def.min + (tier - 1) * def.tierScale * 0.7;
    const scaledMax = def.max + (tier - 1) * def.tierScale;
    let val = Math.round((scaledMin + Math.random() * (scaledMax - scaledMin)) * (0.9 + rarityMult[rarity] * 0.12));
    if (def.key === "critChance") val = Math.min(22, val);
    if (def.key === "cooldownReduction") val = Math.min(18, val);
    if (def.key === "moveSpeed") val = Math.min(22, val);
    if (def.key === "areaSize") val = Math.min(28, val);
    perks.push({
      key: def.key,
      label: def.label,
      value: Math.max(1, val),
      isPercent: def.isPercent,
    });
  }

  let legendary: LegendaryPerk | undefined;
  let name = `${pick(PREFIXES[rarity])} ${pick(SLOT_NOUNS[slot])}`;
  if (rarity === "legendary") {
    legendary = pick(LEGENDARY_PERKS);
    name = `${legendary.name} ${pick(SLOT_NOUNS[slot])}`;
  }

  const salvageValue = Math.round(
    (rarity === "legendary" ? 45 : rarity === "rare" ? 22 : rarity === "magic" ? 10 : 4) * (1 + (tier - 1) * 0.35)
  );

  return {
    id: `item_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    name,
    slot,
    rarity,
    tier,
    baseStatKey,
    baseStatValue,
    perks,
    legendary,
    salvageValue,
  };
}

export function createStarterGear(): Record<GearSlot, GearItem | null> {
  return {
    staff: {
      id: "starter_staff",
      name: "Apprentice Oak Staff",
      slot: "staff",
      rarity: "common",
      tier: 1,
      baseStatKey: "spellPower",
      baseStatValue: 12,
      perks: [],
      salvageValue: 3,
    },
    robe: {
      id: "starter_robe",
      name: "Novice Crypt Robe",
      slot: "robe",
      rarity: "common",
      tier: 1,
      baseStatKey: "maxHp",
      baseStatValue: 35,
      perks: [],
      salvageValue: 3,
    },
    ring: null,
    amulet: null,
  };
}

export function computePlayerStats(equipped: Record<GearSlot, GearItem | null>): PlayerStats {
  let spellPower = 18;
  let maxHp = 120;
  let critChance = 0.08;
  let cooldownReduction = 0;
  let moveSpeedBonus = 0;
  let fusionDamageBonus = 0;
  let areaSizeBonus = 0;
  let lifeOnKill = 2;
  const legendaries = new Set<LegendaryPerkId>();

  for (const slot of GEAR_SLOTS) {
    const item = equipped[slot];
    if (!item) continue;
    if (item.baseStatKey === "spellPower") spellPower += item.baseStatValue;
    else maxHp += item.baseStatValue;

    for (const p of item.perks) {
      switch (p.key) {
        case "spellPower":
          spellPower += p.value;
          break;
        case "maxHp":
          maxHp += p.value;
          break;
        case "critChance":
          critChance += p.value / 100;
          break;
        case "cooldownReduction":
          cooldownReduction += p.value / 100;
          break;
        case "moveSpeed":
          moveSpeedBonus += p.value / 100;
          break;
        case "fusionDamage":
          fusionDamageBonus += p.value / 100;
          break;
        case "areaSize":
          areaSizeBonus += p.value / 100;
          break;
        case "lifeOnKill":
          lifeOnKill += p.value;
          break;
      }
    }
    if (item.legendary) {
      legendaries.add(item.legendary.id);
    }
  }

  return {
    spellPower,
    maxHp,
    critChance: Math.min(0.75, critChance),
    cooldownReduction: Math.min(0.55, cooldownReduction),
    moveSpeed: 1 + Math.min(0.6, moveSpeedBonus),
    fusionDamage: 1 + fusionDamageBonus,
    areaSize: 1 + Math.min(0.75, areaSizeBonus),
    lifeOnKill,
    legendaries,
  };
}

export interface StatDiffRow {
  label: string;
  delta: number;
  isPercent: boolean;
}

export function compareGearItems(candidate: GearItem, current: GearItem | null): StatDiffRow[] {
  const keys: { key: PerkKey; label: string; isPercent: boolean }[] = [
    { key: "spellPower", label: "Spell Power", isPercent: false },
    { key: "maxHp", label: "Max HP", isPercent: false },
    { key: "critChance", label: "Crit Chance", isPercent: true },
    { key: "cooldownReduction", label: "Cooldown Red.", isPercent: true },
    { key: "fusionDamage", label: "Fusion Dmg", isPercent: true },
    { key: "areaSize", label: "Area Size", isPercent: true },
    { key: "moveSpeed", label: "Move Speed", isPercent: true },
    { key: "lifeOnKill", label: "Life on Kill", isPercent: false },
  ];

  const getVal = (item: GearItem | null, key: PerkKey): number => {
    if (!item) return 0;
    let total = item.baseStatKey === key ? item.baseStatValue : 0;
    for (const p of item.perks) {
      if (p.key === key) total += p.value;
    }
    return total;
  };

  const rows: StatDiffRow[] = [];
  for (const k of keys) {
    const delta = getVal(candidate, k.key) - getVal(current, k.key);
    if (delta !== 0) {
      rows.push({ label: k.label, delta, isPercent: k.isPercent });
    }
  }
  return rows;
}

export function getSlotLabel(slot: GearSlot): string {
  return SLOT_LABELS[slot];
}

export function loadSaveData(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SaveData;
      if (parsed && parsed.version === 1 && parsed.equipped) {
        return {
          version: 1,
          highestTier: Math.max(1, parsed.highestTier || 1),
          selectedTier: Math.max(1, Math.min(parsed.highestTier || 1, parsed.selectedTier || 1)),
          arcaneDust: Math.max(0, parsed.arcaneDust || 0),
          totalKills: Math.max(0, parsed.totalKills || 0),
          bossesSlain: Math.max(0, parsed.bossesSlain || 0),
          muted: Boolean(parsed.muted),
          equipped: {
            staff: parsed.equipped.staff ?? null,
            robe: parsed.equipped.robe ?? null,
            ring: parsed.equipped.ring ?? null,
            amulet: parsed.equipped.amulet ?? null,
          },
          bag: Array.isArray(parsed.bag) ? parsed.bag.slice(0, 32) : [],
        };
      }
    }
  } catch {
    // ignore storage errors
  }

  return {
    version: 1,
    highestTier: 1,
    selectedTier: 1,
    arcaneDust: 0,
    totalKills: 0,
    bossesSlain: 0,
    muted: false,
    equipped: createStarterGear(),
    bag: [],
  };
}

export function saveSaveData(data: SaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}
