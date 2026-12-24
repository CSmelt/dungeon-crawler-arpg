import {
  BootsStyle,
  CapeStyle,
  ColorThemeId,
  GearItem,
  GearPerk,
  GearSlot,
  GearVisualStyle,
  GlovesStyle,
  HelmetStyle,
  LegendaryPerk,
  LegendaryPerkId,
  PerkKey,
  PlayerStats,
  Rarity,
  SaveData,
  StaffStyle,
} from "./types";

const SAVE_KEY = "cryptfall_arpg_save_v1";
const SAVE_VERSION = 2;

export const GEAR_SLOTS: GearSlot[] = ["helmet", "cape", "gloves", "boots", "staff"];

const VALID_SLOTS = new Set<string>(GEAR_SLOTS);

const LEGACY_SLOT_MAP: Record<string, GearSlot> = {
  staff: "staff",
  robe: "cape",
  ring: "gloves",
  amulet: "helmet",
};

const SLOT_LABELS: Record<GearSlot, string> = {
  helmet: "Helmet",
  cape: "Cape",
  gloves: "Gloves",
  boots: "Boots",
  staff: "Staff",
};

const PREFIXES: Record<Rarity, string[]> = {
  common: ["Worn", "Ironbound", "Cracked", "Crypt", "Weathered"],
  magic: ["Arcane", "Runic", "Glimmering", "Charged", "Frostwoven"],
  rare: ["Dread", "Stormforged", "Emberheart", "Soulbound", "Cataclysm"],
  legendary: ["Mythic", "Astral", "Oblivion", "Sovereign", "Eternal"],
};

const STYLE_NOUNS: Record<GearVisualStyle, string[]> = {
  wizard_hat: ["Wizard Hat", "Pointed Hat", "Spire Hat"],
  knight_helm: ["Knight Helm", "Greathelm", "Barbute"],
  shadow_hood: ["Shadow Hood", "Cowl", "Shroud"],
  royal_crown: ["Royal Crown", "Diadem", "Circlet"],
  mage_cuffs: ["Mage Cuffs", "Spellgloves", "Wraps"],
  steel_gauntlets: ["Steel Gauntlets", "Vambraces", "Fists"],
  leather_boots: ["Leather Boots", "Striders", "Treads"],
  plated_boots: ["Plated Boots", "Greaves", "Sabatons"],
  flowing_cape: ["Flowing Cape", "Cloak", "Drape"],
  royal_mantle: ["Royal Mantle", "Warcloak", "Shroud"],
  arcane_staff: ["Staff", "Rod", "Scepter"],
  crystal_spire: ["Crystal Spire", "Prism Staff", "Obelisk"],
  runic_crook: ["Runic Crook", "Spellstaff", "Greatstaff"],
};

const HELMET_STYLES: HelmetStyle[] = ["wizard_hat", "knight_helm", "shadow_hood", "royal_crown"];
const GLOVES_STYLES: GlovesStyle[] = ["mage_cuffs", "steel_gauntlets"];
const BOOTS_STYLES: BootsStyle[] = ["leather_boots", "plated_boots"];
const CAPE_STYLES: CapeStyle[] = ["flowing_cape", "royal_mantle"];
const STAFF_STYLES: StaffStyle[] = ["arcane_staff", "crystal_spire", "runic_crook"];

const THEMES_BY_RARITY: Record<Rarity, ColorThemeId[]> = {
  common: ["leather", "steel", "sapphire"],
  magic: ["sapphire", "emerald", "steel", "amethyst"],
  rare: ["amethyst", "crimson", "gold", "sapphire", "emerald"],
  legendary: ["gold", "crimson", "amethyst", "obsidian"],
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

export function defaultVisualStyleForSlot(slot: GearSlot, rarity: Rarity = "common"): GearVisualStyle {
  switch (slot) {
    case "helmet":
      return rarity === "legendary" ? "royal_crown" : "wizard_hat";
    case "gloves":
      return rarity === "rare" || rarity === "legendary" ? "steel_gauntlets" : "mage_cuffs";
    case "boots":
      return rarity === "rare" || rarity === "legendary" ? "plated_boots" : "leather_boots";
    case "cape":
      return rarity === "rare" || rarity === "legendary" ? "royal_mantle" : "flowing_cape";
    case "staff":
      return rarity === "legendary" ? "crystal_spire" : "arcane_staff";
  }
}

export function defaultColorThemeForRarity(rarity: Rarity, slot?: GearSlot): ColorThemeId {
  if (rarity === "common") return slot === "boots" ? "leather" : "sapphire";
  if (rarity === "magic") return "sapphire";
  if (rarity === "rare") return "amethyst";
  return "gold";
}

function pickVisualStyle(slot: GearSlot, rarity: Rarity): GearVisualStyle {
  switch (slot) {
    case "helmet":
      if (rarity === "common") return pick<HelmetStyle>(["wizard_hat", "knight_helm", "shadow_hood"]);
      return pick(HELMET_STYLES);
    case "gloves":
      return pick(GLOVES_STYLES);
    case "boots":
      return pick(BOOTS_STYLES);
    case "cape":
      return rarity === "common" ? "flowing_cape" : pick(CAPE_STYLES);
    case "staff":
      return pick(STAFF_STYLES);
  }
}

function pickColorTheme(slot: GearSlot, style: GearVisualStyle, rarity: Rarity): ColorThemeId {
  if (style === "knight_helm" || style === "steel_gauntlets" || style === "plated_boots") {
    if (rarity === "common") return "steel";
    if (rarity === "magic") return pick<ColorThemeId>(["steel", "sapphire", "obsidian"]);
    return pick<ColorThemeId>(["steel", "gold", "crimson", "obsidian"]);
  }
  if (style === "shadow_hood") {
    return pick<ColorThemeId>(["obsidian", "amethyst", "crimson", "emerald"]);
  }
  if (style === "royal_crown") {
    return pick<ColorThemeId>(["gold", "crimson", "amethyst"]);
  }
  if (style === "leather_boots" && rarity === "common") {
    return "leather";
  }
  return pick(THEMES_BY_RARITY[rarity]);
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

export function generateGearItem(
  tier: number,
  opts?: { slot?: GearSlot; rarity?: Rarity; isBoss?: boolean; visualStyle?: GearVisualStyle; colorTheme?: ColorThemeId }
): GearItem {
  const slot = opts?.slot ?? pick(GEAR_SLOTS);
  const rarity = opts?.rarity ?? rollRarity(tier, Boolean(opts?.isBoss));
  const visualStyle = opts?.visualStyle ?? pickVisualStyle(slot, rarity);
  const colorTheme = opts?.colorTheme ?? pickColorTheme(slot, visualStyle, rarity);

  const rarityMult: Record<Rarity, number> = {
    common: 1.0,
    magic: 1.22,
    rare: 1.48,
    legendary: 1.8,
  };

  const baseStatKey: "spellPower" | "maxHp" =
    slot === "helmet" || slot === "cape" || slot === "boots" ? "maxHp" : "spellPower";
  const rawBase =
    baseStatKey === "spellPower"
      ? (10 + tier * 5.2) * rarityMult[rarity]
      : (24 + tier * 13) * rarityMult[rarity];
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
  const noun = pick(STYLE_NOUNS[visualStyle]);
  let name = `${pick(PREFIXES[rarity])} ${noun}`;
  if (rarity === "legendary") {
    legendary = pick(LEGENDARY_PERKS);
    name = `${legendary.name} ${noun}`;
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
    visualStyle,
    colorTheme,
  };
}

export function createStarterGear(): Record<GearSlot, GearItem | null> {
  return {
    helmet: null,
    cape: {
      id: "starter_cape",
      name: "Traveler's Cloth Cape",
      slot: "cape",
      rarity: "common",
      tier: 1,
      baseStatKey: "maxHp",
      baseStatValue: 22,
      perks: [],
      salvageValue: 3,
      visualStyle: "flowing_cape",
      colorTheme: "sapphire",
    },
    gloves: null,
    boots: {
      id: "starter_boots",
      name: "Worn Leather Boots",
      slot: "boots",
      rarity: "common",
      tier: 1,
      baseStatKey: "maxHp",
      baseStatValue: 18,
      perks: [],
      salvageValue: 3,
      visualStyle: "leather_boots",
      colorTheme: "leather",
    },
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
      visualStyle: "arcane_staff",
      colorTheme: "sapphire",
    },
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
    critChance: Math.min(0.65, critChance),
    cooldownReduction: Math.min(0.55, cooldownReduction),
    moveSpeed: 7.4 * (1 + Math.min(0.55, moveSpeedBonus)),
    fusionDamage: 1 + fusionDamageBonus,
    areaSize: 1 + Math.min(0.6, areaSizeBonus),
    lifeOnKill,
    legendaries,
  };
}

export interface StatDiff {
  label: string;
  delta: number;
  isPercent: boolean;
}

export function compareGearItems(candidate: GearItem, current: GearItem | null): StatDiff[] {
  const keys: { key: PerkKey; label: string; isPercent: boolean }[] = [
    { key: "spellPower", label: "Spell Power", isPercent: false },
    { key: "maxHp", label: "Max HP", isPercent: false },
    { key: "critChance", label: "Crit Chance", isPercent: true },
    { key: "cooldownReduction", label: "Cooldown Red.", isPercent: true },
    { key: "moveSpeed", label: "Move Speed", isPercent: true },
    { key: "fusionDamage", label: "Fusion Dmg", isPercent: true },
    { key: "areaSize", label: "Area Size", isPercent: true },
    { key: "lifeOnKill", label: "Life on Kill", isPercent: false },
  ];

  const tally = (item: GearItem | null): Record<PerkKey, number> => {
    const out: Record<PerkKey, number> = {
      spellPower: 0,
      maxHp: 0,
      critChance: 0,
      cooldownReduction: 0,
      moveSpeed: 0,
      fusionDamage: 0,
      areaSize: 0,
      lifeOnKill: 0,
    };
    if (!item) return out;
    out[item.baseStatKey] += item.baseStatValue;
    for (const p of item.perks) out[p.key] += p.value;
    return out;
  };

  const a = tally(candidate);
  const b = tally(current);

  const diffs: StatDiff[] = [];
  for (const k of keys) {
    const d = a[k.key] - b[k.key];
    if (d !== 0) diffs.push({ label: k.label, delta: d, isPercent: k.isPercent });
  }
  return diffs;
}

export function getSlotLabel(slot: GearSlot): string {
  return SLOT_LABELS[slot];
}

function normalizeLoadedItem(raw: unknown): GearItem | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const rawSlot = typeof obj.slot === "string" ? obj.slot : "";
  let slot: GearSlot | undefined;
  if (VALID_SLOTS.has(rawSlot)) {
    slot = rawSlot as GearSlot;
  } else if (rawSlot in LEGACY_SLOT_MAP) {
    slot = LEGACY_SLOT_MAP[rawSlot];
  } else {
    return null;
  }

  const rarity: Rarity =
    obj.rarity === "common" || obj.rarity === "magic" || obj.rarity === "rare" || obj.rarity === "legendary"
      ? obj.rarity
      : "common";

  const visualStyle: GearVisualStyle =
    typeof obj.visualStyle === "string" && obj.visualStyle in STYLE_NOUNS
      ? (obj.visualStyle as GearVisualStyle)
      : defaultVisualStyleForSlot(slot, rarity);

  const colorTheme: ColorThemeId =
    typeof obj.colorTheme === "string"
      ? (obj.colorTheme as ColorThemeId)
      : defaultColorThemeForRarity(rarity, slot);

  const baseStatKey: "spellPower" | "maxHp" =
    obj.baseStatKey === "spellPower" || obj.baseStatKey === "maxHp"
      ? obj.baseStatKey
      : slot === "staff" || slot === "gloves"
        ? "spellPower"
        : "maxHp";

  return {
    id: typeof obj.id === "string" ? obj.id : `migrated_${Math.random().toString(36).slice(2, 8)}`,
    name: typeof obj.name === "string" ? obj.name : `${SLOT_LABELS[slot]}`,
    slot,
    rarity,
    tier: typeof obj.tier === "number" && obj.tier >= 1 ? obj.tier : 1,
    baseStatKey,
    baseStatValue: typeof obj.baseStatValue === "number" ? obj.baseStatValue : 10,
    perks: Array.isArray(obj.perks) ? (obj.perks as GearPerk[]) : [],
    legendary: obj.legendary && typeof obj.legendary === "object" ? (obj.legendary as LegendaryPerk) : undefined,
    salvageValue: typeof obj.salvageValue === "number" ? obj.salvageValue : 4,
    visualStyle,
    colorTheme,
  };
}

export function loadSaveData(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (parsed && (parsed.version === 1 || parsed.version === SAVE_VERSION) && parsed.equipped && typeof parsed.equipped === "object") {
        const eqRaw = parsed.equipped as Record<string, unknown>;
        const equipped: Record<GearSlot, GearItem | null> = {
          helmet: null,
          cape: null,
          gloves: null,
          boots: null,
          staff: null,
        };

        // Load direct v2 slots first
        for (const slot of GEAR_SLOTS) {
          const item = normalizeLoadedItem(eqRaw[slot]);
          if (item && item.slot === slot) equipped[slot] = item;
        }
        // Migrate any legacy v1 slots (robe -> cape, ring -> gloves, amulet -> helmet)
        for (const [legacyKey, targetSlot] of Object.entries(LEGACY_SLOT_MAP)) {
          if (legacyKey === targetSlot) continue;
          if (!equipped[targetSlot] && eqRaw[legacyKey]) {
            const migrated = normalizeLoadedItem(eqRaw[legacyKey]);
            if (migrated) {
              migrated.slot = targetSlot;
              equipped[targetSlot] = migrated;
            }
          }
        }
        // Ensure a starter staff exists if somehow missing
        if (!equipped.staff) {
          equipped.staff = createStarterGear().staff;
        }

        const rawBag = Array.isArray(parsed.bag) ? parsed.bag : [];
        const bag: GearItem[] = [];
        for (const entry of rawBag) {
          const norm = normalizeLoadedItem(entry);
          if (norm) bag.push(norm);
          if (bag.length >= 32) break;
        }

        const highestTier = Math.max(1, Number(parsed.highestTier) || 1);
        const migratedSave: SaveData = {
          version: SAVE_VERSION,
          highestTier,
          selectedTier: Math.max(1, Math.min(highestTier, Number(parsed.selectedTier) || 1)),
          arcaneDust: Math.max(0, Number(parsed.arcaneDust) || 0),
          totalKills: Math.max(0, Number(parsed.totalKills) || 0),
          bossesSlain: Math.max(0, Number(parsed.bossesSlain) || 0),
          muted: Boolean(parsed.muted),
          equipped,
          bag,
        };
        if (parsed.version !== SAVE_VERSION) {
          saveSaveData(migratedSave);
        }
        return migratedSave;
      }
    }
  } catch {
    // ignore storage errors
  }

  return {
    version: SAVE_VERSION,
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
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...data, version: SAVE_VERSION }));
  } catch {
    // ignore quota errors
  }
}
