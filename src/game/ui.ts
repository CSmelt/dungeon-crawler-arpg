import { DungeonEngine } from "./engine";
import { compareGearItems, GEAR_SLOTS, getSlotLabel } from "./loot";

import { CharacterPreview } from "./preview";

import {
  ELEMENT_COLORS,
  FUSION_INFO,
  FusionId,
  GearItem,
  GearSlot,
  getFusionForPair,
  HudSnapshot,
  PlayerStats,
  RARITY_COLORS,
  SaveData,
  SpellId,
} from "./types";

/** Base move speed used by computePlayerStats (loot.ts): moveSpeed = 7.4 * (1 + bonus). */
const BASE_MOVE_SPEED = 7.4;

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return m + ":" + (s < 10 ? "0" : "") + s;
}


const PIXEL_ICONS: Record<string, string> = {
  staff:
    '<svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges"><rect x="11" y="1" width="3" height="3" fill="#38bdf8"/><rect x="10" y="2" width="5" height="2" fill="#7dd3fc"/><rect x="11" y="4" width="2" height="1" fill="#facc15"/><rect x="9" y="5" width="2" height="2" fill="#854d0e"/><rect x="7" y="7" width="2" height="2" fill="#854d0e"/><rect x="5" y="9" width="2" height="2" fill="#713f12"/><rect x="3" y="11" width="2" height="2" fill="#713f12"/><rect x="2" y="13" width="2" height="2" fill="#451a03"/></svg>',
  helmet:
    '<svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges"><rect x="7" y="1" width="2" height="2" fill="#ef4444"/><rect x="5" y="3" width="6" height="2" fill="#64748b"/><rect x="3" y="5" width="10" height="3" fill="#475569"/><rect x="3" y="8" width="10" height="2" fill="#facc15"/><rect x="3" y="10" width="3" height="4" fill="#334155"/><rect x="10" y="10" width="3" height="4" fill="#334155"/><rect x="6" y="10" width="4" height="3" fill="#0f172a"/></svg>',
  cape:
    '<svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges"><rect x="4" y="1" width="8" height="2" fill="#facc15"/><rect x="4" y="3" width="8" height="3" fill="#2563eb"/><rect x="3" y="6" width="10" height="4" fill="#1d4ed8"/><rect x="2" y="10" width="12" height="3" fill="#1e40af"/><rect x="2" y="13" width="12" height="2" fill="#facc15"/></svg>',
  gloves:
    '<svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges"><rect x="2" y="3" width="5" height="2" fill="#facc15"/><rect x="9" y="3" width="5" height="2" fill="#facc15"/><rect x="2" y="5" width="5" height="3" fill="#475569"/><rect x="9" y="5" width="5" height="3" fill="#475569"/><rect x="2" y="8" width="5" height="5" fill="#64748b"/><rect x="9" y="8" width="5" height="5" fill="#64748b"/><rect x="3" y="13" width="3" height="1" fill="#94a3b8"/><rect x="10" y="13" width="3" height="1" fill="#94a3b8"/></svg>',
  boots:
    '<svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges"><rect x="2" y="3" width="5" height="2" fill="#facc15"/><rect x="9" y="3" width="5" height="2" fill="#facc15"/><rect x="2" y="5" width="4" height="5" fill="#854d0e"/><rect x="10" y="5" width="4" height="5" fill="#854d0e"/><rect x="1" y="10" width="6" height="3" fill="#713f12"/><rect x="9" y="10" width="6" height="3" fill="#713f12"/><rect x="1" y="13" width="6" height="2" fill="#451a03"/><rect x="9" y="13" width="6" height="2" fill="#451a03"/></svg>',
  fire:
    '<svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges"><rect x="7" y="1" width="2" height="2" fill="#fde047"/><rect x="6" y="3" width="4" height="2" fill="#fb923c"/><rect x="4" y="5" width="8" height="3" fill="#f97316"/><rect x="3" y="8" width="10" height="4" fill="#ea580c"/><rect x="5" y="8" width="6" height="4" fill="#facc15"/><rect x="6" y="10" width="4" height="2" fill="#fef9c3"/><rect x="5" y="12" width="6" height="2" fill="#c2410c"/></svg>',
  lightning:
    '<svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges"><rect x="8" y="1" width="4" height="2" fill="#fef08a"/><rect x="6" y="3" width="4" height="2" fill="#facc15"/><rect x="4" y="5" width="6" height="2" fill="#facc15"/><rect x="4" y="7" width="8" height="2" fill="#fde047"/><rect x="7" y="9" width="4" height="2" fill="#eab308"/><rect x="5" y="11" width="4" height="2" fill="#facc15"/><rect x="4" y="13" width="3" height="2" fill="#fef08a"/></svg>',
  frost:
    '<svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges"><rect x="7" y="1" width="2" height="14" fill="#38bdf8"/><rect x="1" y="7" width="14" height="2" fill="#38bdf8"/><rect x="4" y="4" width="2" height="2" fill="#7dd3fc"/><rect x="10" y="4" width="2" height="2" fill="#7dd3fc"/><rect x="4" y="10" width="2" height="2" fill="#7dd3fc"/><rect x="10" y="10" width="2" height="2" fill="#7dd3fc"/><rect x="6" y="6" width="4" height="4" fill="#e0f2fe"/></svg>',
  dodge:
    '<svg class="px-icon" viewBox="0 0 16 16" shape-rendering="crispEdges"><rect x="2" y="5" width="4" height="2" fill="#94a3b8"/><rect x="1" y="9" width="5" height="2" fill="#64748b"/><rect x="7" y="4" width="4" height="5" fill="#cbd5e1"/><rect x="7" y="9" width="7" height="4" fill="#e2e8f0"/><rect x="10" y="3" width="3" height="2" fill="#38bdf8"/><rect x="7" y="13" width="7" height="1" fill="#475569"/></svg>',
};

export class GameUI {
  private root: HTMLElement;
  private engine: DungeonEngine;
  private latestHud: HudSnapshot | null = null;
  private latestSave: SaveData | null = null;
  private latestStats: PlayerStats | null = null;

  private touchMode = false;
  private gearOpen = false;
  private manualPaused = false;
  private gearFromPause = false;
  private compareOpen = false;
  private preview: CharacterPreview | null = null;
  private selectedBagIndex: number | null = null;
  private selectedSlot: GearSlot | null = null;
  private pauseOverlay!: HTMLElement;
  private pauseMetaEl!: HTMLElement;
  private btnPauseSound!: HTMLButtonElement;
  private charDetailEl!: HTMLElement;
  private previewHost!: HTMLElement;
  private inspectContext: { item: GearItem; lootId?: string; bagIndex?: number } | null = null;

  private topTierEl!: HTMLElement;
  private topWaveEl!: HTMLElement;
  private topHpFill!: HTMLElement;
  private topHpText!: HTMLElement;
  private topDustEl!: HTMLElement;
  private topGamepadEl!: HTMLElement;
  private topBagBadge!: HTMLElement;
  private btnMute!: HTMLButtonElement;
  private btnTouch!: HTMLButtonElement;

  private bossBarWrap!: HTMLElement;
  private bossNameEl!: HTMLElement;
  private bossHpFill!: HTMLElement;
  private bossHpText!: HTMLElement;

  private primeBanner!: HTMLElement;
  private primeBarFill!: HTMLElement;
  private primeText!: HTMLElement;
  private comboBanner!: HTMLElement;
  private comboTimer: number | null = null;

  private lootLayer!: HTMLElement;
  private floatLayer!: HTMLElement;
  private spellBar!: HTMLElement;
  private touchLayer!: HTMLElement;

  private titleOverlay!: HTMLElement;
  private tierSelectEl!: HTMLElement;
  private victoryOverlay!: HTMLElement;
  private victoryMetaEl!: HTMLElement;
  private btnNextTier!: HTMLButtonElement;
  private defeatOverlay!: HTMLElement;

  private compareModal!: HTMLElement;
  private compareBody!: HTMLElement;
  private gearModal!: HTMLElement;
  private gearBody!: HTMLElement;

  private spellButtons: Map<string, HTMLElement[]> = new Map();

  constructor(root: HTMLElement, engine: DungeonEngine) {
    this.root = root;
    this.engine = engine;
    this.touchMode =
      "ontouchstart" in window || navigator.maxTouchPoints > 0 || window.matchMedia("(pointer: coarse)").matches;
    this.buildDom();
    this.bindTouchSticks();
    this.applyTouchMode();
  }

  private buildDom(): void {
    const hud = document.createElement("div");
    hud.className = "hud-root";
    hud.innerHTML = `
      <div class="loot-layer" id="lootLayer"></div>
      <div class="float-layer" id="floatLayer"></div>

      <header class="top-bar">
        <div class="top-left">
          <div class="tier-pill" id="topTier">TIER 1</div>
          <div class="wave-pill" id="topWave">Wave 1/3</div>
          <div class="hp-wrap">
            <div class="hp-fill" id="topHpFill"></div>
            <span class="hp-text" id="topHpText">120 / 120</span>
          </div>
        </div>
        <div class="top-right">
          <span class="gamepad-badge hidden" id="topGamepad">PAD</span>
          <div class="dust-pill" id="topDust" title="Arcane Dust">0</div>
          <button class="icon-btn" id="btnPause" title="Pause (Esc / P)">⏸</button>
          <button class="icon-btn" id="btnGear" title="Character &amp; Gear (I)">
            Gear <span class="badge" id="topBagBadge">0</span>
          </button>
          <button class="icon-btn" id="btnTouch" title="Toggle Touch Controls">Touch</button>
          <button class="icon-btn" id="btnMute" title="Toggle Sound">SFX</button>
        </div>
      </header>

      <div class="boss-bar hidden" id="bossBarWrap">
        <div class="boss-header">
          <span id="bossName">BOSS</span>
          <span id="bossHpText">0 / 0</span>
        </div>
        <div class="boss-track"><div class="boss-fill" id="bossHpFill"></div></div>
      </div>

      <div class="combo-banner hidden" id="comboBanner"></div>

      <div class="prime-banner hidden" id="primeBanner">
        <div class="prime-text" id="primeText">PRIMED: FIRE — cast Lightning or Frost to FUSE!</div>
        <div class="prime-track"><div class="prime-fill" id="primeBarFill"></div></div>
      </div>

      <div class="spell-bar" id="spellBar">
        <button class="spell-btn fire" data-spell="fire">
          <span class="spell-key">1/LMB</span>
          ${PIXEL_ICONS.fire}
          <span class="spell-name">Fireball</span>
          <span class="fuse-tag hidden"></span>
          <div class="cd-overlay"></div>
        </button>
        <button class="spell-btn lightning" data-spell="lightning">
          <span class="spell-key">2/RMB</span>
          ${PIXEL_ICONS.lightning}
          <span class="spell-name">Arc Bolt</span>
          <span class="fuse-tag hidden"></span>
          <div class="cd-overlay"></div>
        </button>
        <button class="spell-btn frost" data-spell="frost">
          <span class="spell-key">3/Q</span>
          ${PIXEL_ICONS.frost}
          <span class="spell-name">Frost</span>
          <span class="fuse-tag hidden"></span>
          <div class="cd-overlay"></div>
        </button>
        <button class="spell-btn dodge" data-action="dodge">
          <span class="spell-key">SPACE</span>
          ${PIXEL_ICONS.dodge}
          <span class="spell-name">Dodge</span>
          <div class="cd-overlay"></div>
        </button>
      </div>

      <div class="touch-layer hidden" id="touchLayer">
        <div class="stick-zone left" id="moveStick">
          <div class="stick-base"><div class="stick-knob" id="moveKnob"></div></div>
          <span class="stick-label">MOVE</span>
        </div>

        <div class="touch-right-cluster">
          <div class="stick-zone right" id="aimStick">
            <div class="stick-base"><div class="stick-knob" id="aimKnob"></div></div>
            <span class="stick-label">AIM</span>
          </div>
          <div class="touch-spells">
            <button class="t-btn fire" data-spell="fire">
              ${PIXEL_ICONS.fire}<span class="t-title">FIRE</span>
              <span class="fuse-tag hidden"></span>
              <div class="cd-overlay"></div>
            </button>
            <button class="t-btn lightning" data-spell="lightning">
              ${PIXEL_ICONS.lightning}<span class="t-title">BOLT</span>
              <span class="fuse-tag hidden"></span>
              <div class="cd-overlay"></div>
            </button>
            <button class="t-btn frost" data-spell="frost">
              ${PIXEL_ICONS.frost}<span class="t-title">FROST</span>
              <span class="fuse-tag hidden"></span>
              <div class="cd-overlay"></div>
            </button>
            <button class="t-btn dodge" data-action="dodge">
              ${PIXEL_ICONS.dodge}<span class="t-title">DODGE</span>
              <div class="cd-overlay"></div>
            </button>
          </div>
        </div>
      </div>

      <div class="overlay" id="titleOverlay">
        <div class="panel title-panel">
          <div class="eyebrow">CO-OP CHAOS ARPG · RETRO EDITION</div>
          <h1>CRYPTFALL</h1>
          <p class="subtitle">Pure tiered dungeon farming, ragdoll spell physics, and Co-op Ability Fusion with your clumsy wizard buddy Pip!</p>
          <div class="fusion-legend">
            <div><strong style="color:#fb923c">Fire + Lightning</strong> = Plasma Storm</div>
            <div><strong style="color:#f472b6">Fire + Frost</strong> = Thermal Shatter</div>
            <div><strong style="color:#38bdf8">Lightning + Frost</strong> = Cryo Conduit</div>
          </div>
          <div class="tier-picker">
            <span class="picker-label">Select Dungeon Tier</span>
            <div class="tier-buttons" id="tierSelect"></div>
          </div>
          <button class="primary-btn" id="btnStartRun">ENTER DUNGEON</button>
          <div class="controls-hint">
            <span><strong>PC:</strong> WASD Move · Mouse Aim · 1/2/3 or LMB/RMB/Q Spells · Space Dodge · F Loot · I Gear</span>
            <span><strong>Pad / Phone:</strong> Twin-Stick Aim + Spell Buttons (Optimized for Landscape!)</span>
          </div>
        </div>
      </div>

      <div class="overlay hidden" id="victoryOverlay">
        <div class="panel outcome-panel">
          <div class="eyebrow" style="color:#facc15">TIER CLEARED</div>
          <h2>BOSS VANQUISHED</h2>
          <p class="subtitle" id="victoryMeta">Tier 1 cleared — Tier 2 unlocked!</p>
          <p class="tiny-hint">Tap any glowing loot beam on the floor or inspect your Gear before descending.</p>
          <div class="btn-row">
            <button class="primary-btn" id="btnNextTier">NEXT TIER</button>
            <button class="secondary-btn" id="btnReplayTier">REPLAY TIER</button>
            <button class="secondary-btn" id="btnVictoryGear">GEAR</button>
          </div>
        </div>
      </div>

      <div class="overlay hidden" id="defeatOverlay">
        <div class="panel outcome-panel">
          <div class="eyebrow" style="color:#f87171">YOU FELL IN THE CRYPT</div>
          <h2>RUN ENDED</h2>
          <p class="subtitle">All equipped and looted gear is safely preserved.</p>
          <div class="btn-row">
            <button class="primary-btn" id="btnRetryTier">RETRY TIER</button>
            <button class="secondary-btn" id="btnDefeatGear">GEAR</button>
          </div>
        </div>
      </div>

      <div class="overlay hidden" id="compareModal">
        <div class="panel modal-panel">
          <div class="modal-header">
            <h3>INSPECT LOOT</h3>
            <button class="close-btn" id="btnCloseCompare">✕</button>
          </div>
          <div id="compareBody"></div>
        </div>
      </div>

      <div class="overlay hidden pause-overlay" id="pauseOverlay">
        <div class="panel pause-panel">
          <div class="eyebrow">GAME PAUSED</div>
          <h2>PAUSED</h2>
          <p class="subtitle" id="pauseMeta">Tier 1</p>
          <div class="pause-menu">
            <button class="primary-btn" id="btnResume">▶ RESUME</button>
            <button class="secondary-btn" id="btnPauseRestart">↻ RESTART TIER</button>
            <button class="secondary-btn" id="btnPauseSound">🔊 SOUND ON</button>
            <button class="secondary-btn" id="btnPauseGear">⚔ CHARACTER &amp; GEAR</button>
          </div>
          <div class="controls-hint"><span>Esc / P / Start to resume</span></div>
        </div>
      </div>

      <div class="overlay hidden" id="gearModal">
        <div class="panel char-panel">
          <div class="modal-header">
            <h3>CHARACTER &amp; GEAR <span class="paused-tag">⏸ PAUSED</span></h3>
            <button class="close-btn" id="btnCloseGear">✕</button>
          </div>
          <div class="char-layout">
            <section class="char-paperdoll" id="gearBody">
              <div class="pd-col" id="pdLeft"></div>
              <div class="pd-stage">
                <div class="preview-host" id="previewHost"></div>
                <div class="preview-hint">Drag to rotate</div>
              </div>
              <div class="pd-col" id="pdRight"></div>
            </section>
            <section class="char-stats" id="charStats"></section>
            <section class="char-bag">
              <div class="bag-head" id="bagHead"></div>
              <div class="bag-grid char-bag-grid" id="charBag"></div>
              <div class="char-detail" id="charDetail"></div>
            </section>
          </div>
        </div>
      </div>
    `;
    this.root.appendChild(hud);

    this.topTierEl = hud.querySelector("#topTier")!;
    this.topWaveEl = hud.querySelector("#topWave")!;
    this.topHpFill = hud.querySelector("#topHpFill")!;
    this.topHpText = hud.querySelector("#topHpText")!;
    this.topDustEl = hud.querySelector("#topDust")!;
    this.topGamepadEl = hud.querySelector("#topGamepad")!;
    this.topBagBadge = hud.querySelector("#topBagBadge")!;
    this.btnMute = hud.querySelector("#btnMute")!;
    this.btnTouch = hud.querySelector("#btnTouch")!;

    this.bossBarWrap = hud.querySelector("#bossBarWrap")!;
    this.bossNameEl = hud.querySelector("#bossName")!;
    this.bossHpFill = hud.querySelector("#bossHpFill")!;
    this.bossHpText = hud.querySelector("#bossHpText")!;

    this.primeBanner = hud.querySelector("#primeBanner")!;
    this.primeBarFill = hud.querySelector("#primeBarFill")!;
    this.primeText = hud.querySelector("#primeText")!;
    this.comboBanner = hud.querySelector("#comboBanner")!;

    this.lootLayer = hud.querySelector("#lootLayer")!;
    this.floatLayer = hud.querySelector("#floatLayer")!;
    this.spellBar = hud.querySelector("#spellBar")!;
    this.touchLayer = hud.querySelector("#touchLayer")!;

    this.titleOverlay = hud.querySelector("#titleOverlay")!;
    this.tierSelectEl = hud.querySelector("#tierSelect")!;
    this.victoryOverlay = hud.querySelector("#victoryOverlay")!;
    this.victoryMetaEl = hud.querySelector("#victoryMeta")!;
    this.btnNextTier = hud.querySelector("#btnNextTier")!;
    this.defeatOverlay = hud.querySelector("#defeatOverlay")!;

    this.compareModal = hud.querySelector("#compareModal")!;
    this.compareBody = hud.querySelector("#compareBody")!;
    this.gearModal = hud.querySelector("#gearModal")!;
    this.gearBody = hud.querySelector("#gearBody")!;
    this.pauseOverlay = hud.querySelector("#pauseOverlay")!;
    this.pauseMetaEl = hud.querySelector("#pauseMeta")!;
    this.btnPauseSound = hud.querySelector("#btnPauseSound")!;
    this.charDetailEl = hud.querySelector("#charDetail")!;
    this.previewHost = hud.querySelector("#previewHost")!;

    const keys = ["fire", "lightning", "frost", "dodge"];
    for (const k of keys) this.spellButtons.set(k, []);

    hud.querySelectorAll<HTMLElement>("[data-spell]").forEach((btn) => {
      const sp = btn.dataset.spell as SpellId;
      this.spellButtons.get(sp)?.push(btn);
      btn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.engine.input.triggerSpell(sp);
      });
    });

    hud.querySelectorAll<HTMLElement>('[data-action="dodge"]').forEach((btn) => {
      this.spellButtons.get("dodge")?.push(btn);
      btn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.engine.input.triggerDodge();
      });
    });

    hud.querySelector("#btnGear")!.addEventListener("click", () => this.toggleGearModal());
    hud.querySelector("#btnPause")!.addEventListener("click", () => this.togglePause());
    hud.querySelector("#btnResume")!.addEventListener("click", () => this.resumeFromPauseMenu());
    hud.querySelector("#btnPauseRestart")!.addEventListener("click", () => {
      const tier = this.latestHud?.tier ?? this.engine.save.selectedTier;
      this.manualPaused = false;
      this.gearFromPause = false;
      if (this.gearOpen) this.closeGearModal();
      this.engine.startRun(tier);
      this.syncPause();
    });
    this.btnPauseSound.addEventListener("click", () => {
      this.engine.setMuted(!this.engine.save.muted);
      this.syncSoundButtons();
    });
    hud.querySelector("#btnPauseGear")!.addEventListener("click", () => this.openGearModal(true));
    this.btnTouch.addEventListener("click", () => {
      this.touchMode = !this.touchMode;
      this.applyTouchMode();
    });
    this.btnMute.addEventListener("click", () => {
      const next = !this.engine.save.muted;
      this.engine.setMuted(next);
      this.syncSoundButtons();
    });

    hud.querySelector("#btnStartRun")!.addEventListener("click", () => {
      this.titleOverlay.classList.add("hidden");
      this.engine.startRun(this.engine.save.selectedTier);
    });
    this.btnNextTier.addEventListener("click", () => {
      this.victoryOverlay.classList.add("hidden");
      this.engine.startRun((this.latestHud?.tier ?? 1) + 1);
    });
    hud.querySelector("#btnReplayTier")!.addEventListener("click", () => {
      this.victoryOverlay.classList.add("hidden");
      this.engine.startRun(this.latestHud?.tier ?? 1);
    });
    hud.querySelector("#btnVictoryGear")!.addEventListener("click", () => this.openGearModal());
    hud.querySelector("#btnRetryTier")!.addEventListener("click", () => {
      this.defeatOverlay.classList.add("hidden");
      this.engine.startRun(this.latestHud?.tier ?? 1);
    });
    hud.querySelector("#btnDefeatGear")!.addEventListener("click", () => this.openGearModal());

    hud.querySelector("#btnCloseCompare")!.addEventListener("click", () => this.closeCompareModal());
    hud.querySelector("#btnCloseGear")!.addEventListener("click", () => this.closeGearModal());
  }

  private bindTouchSticks(): void {
    const setupStick = (
      zoneId: string,
      knobId: string,
      onChange: (x: number, y: number, active: boolean) => void
    ) => {
      const zone = this.root.querySelector<HTMLElement>(zoneId)!;
      const knob = this.root.querySelector<HTMLElement>(knobId)!;
      let activeId: number | null = null;

      const updateFromPoint = (clientX: number, clientY: number) => {
        const rect = zone.getBoundingClientRect();
        const maxR = Math.max(24, rect.width * 0.34);
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        let dx = clientX - cx;
        let dy = clientY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > maxR) {
          dx = (dx / dist) * maxR;
          dy = (dy / dist) * maxR;
        }
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
        onChange(dx / maxR, dy / maxR, true);
      };

      zone.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        activeId = e.pointerId;
        zone.setPointerCapture(e.pointerId);
        updateFromPoint(e.clientX, e.clientY);
      });
      zone.addEventListener("pointermove", (e) => {
        if (e.pointerId !== activeId) return;
        e.preventDefault();
        updateFromPoint(e.clientX, e.clientY);
      });
      const end = (e: PointerEvent) => {
        if (e.pointerId !== activeId) return;
        activeId = null;
        knob.style.transform = "translate(0px, 0px)";
        onChange(0, 0, false);
      };
      zone.addEventListener("pointerup", end);
      zone.addEventListener("pointercancel", end);
    };

    setupStick("#moveStick", "#moveKnob", (x, y) => {
      this.engine.input.touchMoveX = x;
      this.engine.input.touchMoveZ = y;
    });

    setupStick("#aimStick", "#aimKnob", (x, y, active) => {
      this.engine.input.touchAimX = x;
      this.engine.input.touchAimZ = y;
      this.engine.input.touchAimActive = active && Math.hypot(x, y) > 0.14;
    });
  }

  private applyTouchMode(): void {
    this.touchLayer.classList.toggle("hidden", !this.touchMode);
    this.spellBar.classList.toggle("hidden", this.touchMode);
    this.btnTouch.classList.toggle("active", this.touchMode);
  }

  public onSaveChanged(save: SaveData, stats: PlayerStats): void {
    this.latestSave = save;
    this.latestStats = stats;
    this.syncSoundButtons();
    this.renderTierSelector();
    if (this.gearOpen) this.renderGearModal();
  }

  private renderTierSelector(): void {
    if (!this.latestSave) return;
    const maxT = Math.max(1, this.latestSave.highestTier);
    const startT = Math.max(1, maxT - 4);
    this.tierSelectEl.innerHTML = "";
    for (let t = startT; t <= maxT; t++) {
      const b = document.createElement("button");
      b.className = "tier-choice" + (t === this.latestSave.selectedTier ? " selected" : "");
      b.textContent = "Tier " + t;
      b.addEventListener("click", () => {
        this.engine.save.selectedTier = t;
        this.renderTierSelector();
      });
      this.tierSelectEl.appendChild(b);
    }
  }

  public onHudUpdate(hud: HudSnapshot): void {
    this.latestHud = hud;

    this.topTierEl.textContent = "TIER " + hud.tier;
    this.topWaveEl.textContent =
      hud.wave >= hud.totalWaves ? "BOSS WAVE" : "W" + hud.wave + "/" + (hud.totalWaves - 1) + " · " + hud.enemiesRemaining;
    const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
    this.topHpFill.style.width = hpPct + "%";
    this.topHpText.textContent = hud.hp + " / " + hud.maxHp;
    this.topDustEl.textContent = "✦ " + hud.arcaneDust;
    this.topBagBadge.textContent = String(hud.bagCount);
    this.topGamepadEl.classList.toggle("hidden", !hud.gamepadConnected);

    if (hud.boss) {
      this.bossBarWrap.classList.remove("hidden");
      this.bossNameEl.textContent = hud.boss.name;
      this.bossHpText.textContent = hud.boss.hp + " / " + hud.boss.maxHp;
      this.bossHpFill.style.width = Math.max(0, (hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100) + "%";
    } else {
      this.bossBarWrap.classList.add("hidden");
    }

    // Prime banner (Player OR Co-op Buddy Pip!)
    const fusionReady = hud.cooldowns.fusion <= 0;
    const activePrime = hud.primed ?? hud.buddyPrimed;
    const isBuddyPrime = !hud.primed && Boolean(hud.buddyPrimed);

    if (activePrime && fusionReady) {
      const el = activePrime.element;
      const others = (["fire", "lightning", "frost"] as SpellId[]).filter((s) => s !== el);
      this.primeBanner.classList.remove("hidden");
      this.primeBanner.classList.toggle("coop-prime", isBuddyPrime);
      this.primeText.textContent = isBuddyPrime
        ? "PIP PRIMED: " + ELEMENT_COLORS[el].label + " — cast " + ELEMENT_COLORS[others[0]].label + " or " + ELEMENT_COLORS[others[1]].label + " to CO-OP FUSE!"
        : "PRIMED: " + ELEMENT_COLORS[el].label + " — cast " + ELEMENT_COLORS[others[0]].label + " or " + ELEMENT_COLORS[others[1]].label + " to FUSE!";
      this.primeBarFill.style.backgroundColor = isBuddyPrime ? "#34d399" : ELEMENT_COLORS[el].hex;
      this.primeBarFill.style.width = (activePrime.remaining / activePrime.duration) * 100 + "%";
    } else {
      this.primeBanner.classList.add("hidden");
    }

    const cdMap: Record<string, [number, number]> = {
      fire: [hud.cooldowns.fire, hud.cooldowns.fireMax],
      lightning: [hud.cooldowns.lightning, hud.cooldowns.lightningMax],
      frost: [hud.cooldowns.frost, hud.cooldowns.frostMax],
      dodge: [hud.cooldowns.dodge, hud.cooldowns.dodgeMax],
    };

    for (const [key, btns] of this.spellButtons.entries()) {
      const [rem, max] = cdMap[key];
      const pct = max > 0 ? Math.min(100, (rem / max) * 100) : 0;
      for (const btn of btns) {
        const overlay = btn.querySelector<HTMLElement>(".cd-overlay");
        if (overlay) overlay.style.height = pct + "%";

        const fuseTag = btn.querySelector<HTMLElement>(".fuse-tag");
        if (fuseTag && key !== "dodge") {
          const sp = key as SpellId;
          const canSelfFuse = hud.primed && hud.primed.element !== sp && fusionReady;
          const canCoopFuse = !canSelfFuse && hud.buddyPrimed && hud.buddyPrimed.element !== sp && fusionReady;
          if (canSelfFuse || canCoopFuse) {
            const sourceEl = canSelfFuse ? hud.primed!.element : hud.buddyPrimed!.element;
            const fusionId = getFusionForPair(sourceEl, sp);
            btn.classList.add("fuse-ready");
            fuseTag.classList.remove("hidden");
            fuseTag.textContent = fusionId ? (canCoopFuse ? "CO-OP!" : "FUSE!") : "";
          } else {
            btn.classList.remove("fuse-ready");
            fuseTag.classList.add("hidden");
          }
          btn.classList.toggle("is-primed", hud.primed?.element === sp);
        }
      }
    }

    if ((hud.state === "title" || hud.state === "defeat") && this.manualPaused) {
      this.manualPaused = false;
      this.syncPause();
    }
    const pauseMenuShown = !this.pauseOverlay.classList.contains("hidden");
    this.titleOverlay.classList.toggle("hidden", hud.state !== "title");
    if (hud.state === "victory" && !this.gearOpen && !this.inspectContext && !pauseMenuShown) {
      this.victoryOverlay.classList.remove("hidden");
      this.victoryMetaEl.textContent =
        "Tier " + hud.tier + " cleared in " + formatTime(hud.runTime) + " · Tier " + (hud.tier + 1) + " unlocked!";
      this.btnNextTier.textContent = "ENTER TIER " + (hud.tier + 1);
    } else if (hud.state !== "victory") {
      this.victoryOverlay.classList.add("hidden");
    }

    if (hud.state === "defeat" && !this.gearOpen && !this.inspectContext && !pauseMenuShown) {
      this.defeatOverlay.classList.remove("hidden");
    } else if (hud.state !== "defeat") {
      this.defeatOverlay.classList.add("hidden");
    }

    this.renderLootPills(hud);
  }

  private renderLootPills(hud: HudSnapshot): void {
    const existing = new Map<string, HTMLElement>();
    this.lootLayer.querySelectorAll<HTMLElement>(".loot-pill").forEach((el) => {
      if (el.dataset.lootId) existing.set(el.dataset.lootId, el);
    });

    const seen = new Set<string>();
    for (const l of hud.visibleLootLabels) {
      seen.add(l.id);
      let pill = existing.get(l.id);
      if (!pill) {
        pill = document.createElement("button");
        pill.className = "loot-pill rarity-" + l.item.rarity;
        pill.dataset.lootId = l.id;
        pill.textContent = l.item.name;
        const lid = l.id;
        pill.addEventListener("click", (e) => {
          e.stopPropagation();
          this.engine.inspectLootById(lid);
        });
        this.lootLayer.appendChild(pill);
      }
      pill.style.left = l.screenX + "px";
      pill.style.top = l.screenY + "px";
      pill.classList.toggle("nearby", l.distance < 4.8);
    }

    for (const [id, el] of existing.entries()) {
      if (!seen.has(id)) el.remove();
    }
  }

  public onComboBanner(fusion: FusionId, isCoop = false): void {
    const info = FUSION_INFO[fusion];
    const title = isCoop ? "CO-OP " + info.name : info.name;
    const sub = isCoop ? "CO-OP FUSION · YOU + PIP · " + info.subtitle : info.subtitle;
    this.comboBanner.innerHTML =
      '<div class="combo-title" style="color:' +
      (isCoop ? "#34d399" : info.color) +
      '">' +
      title +
      '</div><div class="combo-sub">' +
      sub +
      "</div>";
    this.comboBanner.classList.remove("hidden");
    this.comboBanner.classList.remove("pop");
    void this.comboBanner.offsetWidth;
    this.comboBanner.classList.add("pop");

    if (this.comboTimer !== null) window.clearTimeout(this.comboTimer);
    this.comboTimer = window.setTimeout(() => {
      this.comboBanner.classList.add("hidden");
    }, 1350);
  }

  public onFloatingText(screenX: number, screenY: number, text: string, color: string, big = false): void {
    const el = document.createElement("div");
    el.className = "float-dmg" + (big ? " big" : "");
    el.textContent = text;
    el.style.color = color;
    el.style.left = screenX + "px";
    el.style.top = screenY + "px";
    this.floatLayer.appendChild(el);
    window.setTimeout(() => el.remove(), 750);
  }

  public onBuddySpeech(screenX: number, screenY: number, text: string): void {
    const el = document.createElement("div");
    el.className = "buddy-bubble";
    el.textContent = "Pip: " + text;
    el.style.left = Math.max(70, Math.min(window.innerWidth - 70, screenX)) + "px";
    el.style.top = Math.max(54, Math.min(window.innerHeight - 80, screenY)) + "px";
    this.floatLayer.appendChild(el);
    window.setTimeout(() => el.remove(), 1750);
  }

  public openCompareModal(item: GearItem, lootId?: string, bagIndex?: number): void {
    this.inspectContext = { item, lootId, bagIndex };
    this.compareOpen = true;
    this.victoryOverlay.classList.add("hidden");
    this.compareModal.classList.remove("hidden");
    this.syncPause();

    const equipped = this.engine.save.equipped[item.slot];
    const diffs = compareGearItems(item, equipped);

    const diffHtml =
      diffs.length === 0
        ? '<div class="diff-even">Identical stats</div>'
        : diffs
            .map((d) => {
              const cls = d.delta > 0 ? "diff-up" : "diff-down";
              const arrow = d.delta > 0 ? "▲ +" : "▼ ";
              const suf = d.isPercent ? "%" : "";
              return `<div class="diff-row ${cls}"><span>${d.label}</span><span>${arrow}${d.delta}${suf}</span></div>`;
            })
            .join("");

    this.compareBody.innerHTML = `
      <div class="compare-grid">
        <div class="item-card-wrap">
          <div class="card-tag">NEW DROP</div>
          ${this.renderItemCardHtml(item)}
        </div>
        <div class="item-card-wrap">
          <div class="card-tag">EQUIPPED (${getSlotLabel(item.slot)})</div>
          ${equipped ? this.renderItemCardHtml(equipped) : '<div class="empty-card">Empty Slot</div>'}
        </div>
      </div>
      <div class="diff-box">
        <div class="diff-title">Stat Change if Equipped</div>
        ${diffHtml}
      </div>
      <div class="btn-row">
        <button class="primary-btn" id="btnDoEquip">EQUIP</button>
        <button class="danger-btn" id="btnDoSalvage">SALVAGE (+${item.salvageValue} Dust)</button>
        ${lootId ? '<button class="secondary-btn" id="btnDoBag">STASH IN BAG</button>' : ""}
      </div>
    `;

    this.compareBody.querySelector("#btnDoEquip")!.addEventListener("click", () => {
      this.engine.equipItem(item, lootId, bagIndex);
      this.closeCompareModal();
    });
    this.compareBody.querySelector("#btnDoSalvage")!.addEventListener("click", () => {
      this.engine.salvageItem(item, lootId, bagIndex);
      this.closeCompareModal();
    });
    const bagBtn = this.compareBody.querySelector("#btnDoBag");
    if (bagBtn && lootId) {
      bagBtn.addEventListener("click", () => {
        this.engine.storeLootToBag(lootId);
        this.closeCompareModal();
      });
    }
  }

  public closeCompareModal(): void {
    this.inspectContext = null;
    this.compareOpen = false;
    this.compareModal.classList.add("hidden");
    if (this.gearOpen) this.renderGearModal();
    this.syncPause();
  }

  public toggleGearModal(): void {
    if (this.compareOpen) return;
    if (this.gearOpen) this.closeGearModal();
    else this.openGearModal(this.manualPaused);
  }

  public openGearModal(fromPause = false): void {
    if (this.gearOpen) return;
    const st = this.engine.getState();
    if (st === "title") return;
    this.gearOpen = true;
    this.gearFromPause = fromPause;
    this.selectedBagIndex = null;
    this.selectedSlot = null;
    this.victoryOverlay.classList.add("hidden");
    this.defeatOverlay.classList.add("hidden");
    this.gearModal.classList.remove("hidden");
    this.renderGearModal();
    if (!this.preview) this.preview = new CharacterPreview(this.previewHost);
    this.preview.setGear(this.engine.save.equipped);
    this.preview.start();
    this.syncPause();
  }

  public closeGearModal(): void {
    if (!this.gearOpen) return;
    this.gearOpen = false;
    this.gearFromPause = false;
    this.gearModal.classList.add("hidden");
    this.preview?.stop();
    this.syncPause();
  }

  // ==================== PAUSE ====================

  private canPause(): boolean {
    const st = this.engine.getState();
    return st === "playing" || st === "victory";
  }

  public togglePause(): void {
    // Esc / P / Start / Pause button: close the topmost menu first, otherwise toggle manual pause.
    if (this.compareOpen) {
      this.closeCompareModal();
      return;
    }
    if (this.gearOpen) {
      this.closeGearModal();
      return;
    }
    if (this.manualPaused) {
      this.resumeFromPauseMenu();
      return;
    }
    if (!this.canPause()) return;
    this.manualPaused = true;
    this.syncPause();
  }

  private resumeFromPauseMenu(): void {
    this.manualPaused = false;
    this.syncPause();
  }

  private syncPause(): void {
    const st = this.engine.getState();
    if (st === "title" || st === "defeat") this.manualPaused = false;
    const modalPaused = this.gearOpen || this.compareOpen;
    const isPaused = this.manualPaused || modalPaused;
    this.engine.setPaused(isPaused);
    this.engine.setUiBlocksCombat(isPaused);
    const showPauseMenu = this.manualPaused && !this.gearOpen && !this.compareOpen;
    this.pauseOverlay.classList.toggle("hidden", !showPauseMenu);
    if (showPauseMenu) {
      const h = this.latestHud;
      this.pauseMetaEl.textContent = h
        ? "Tier " + h.tier + " · " + (h.wave >= h.totalWaves ? "Boss wave" : "Wave " + h.wave + "/" + (h.totalWaves - 1))
        : "";
    }
    this.syncSoundButtons();
  }

  private syncSoundButtons(): void {
    const muted = this.engine.save.muted;
    this.btnMute.textContent = muted ? "Muted" : "SFX";
    this.btnMute.classList.toggle("active", muted);
    if (this.btnPauseSound) this.btnPauseSound.textContent = muted ? "🔇 SOUND OFF" : "🔊 SOUND ON";
  }

  private slotIcon(slot: GearSlot): string {
    return PIXEL_ICONS[slot] ?? PIXEL_ICONS.staff;
  }

  private renderGearModal(): void {
    const save = this.latestSave ?? this.engine.save;
    const stats = this.latestStats ?? this.engine.stats;

    const slotHtml = (slot: GearSlot) => {
      const it = save.equipped[slot];
      const rar = it ? it.rarity : "empty";
      const col = it ? RARITY_COLORS[it.rarity].hex : "#64748b";
      return `
        <button class="pd-slot rarity-${rar}${this.selectedSlot === slot ? " selected" : ""}" data-slot="${slot}">
          <span class="pd-icon">${this.slotIcon(slot)}</span>
          <span class="pd-slotname">${getSlotLabel(slot)}</span>
          <span class="pd-itemname" style="color:${col}">${it ? escapeHtml(it.name) : "Empty"}</span>
        </button>
      `;
    };
    this.gearModal.querySelector("#pdLeft")!.innerHTML = slotHtml("helmet") + slotHtml("cape") + slotHtml("gloves");
    this.gearModal.querySelector("#pdRight")!.innerHTML = slotHtml("staff") + slotHtml("boots");

    const legs: string[] = [];
    for (const slot of GEAR_SLOTS) {
      const it = save.equipped[slot];
      if (it?.legendary) legs.push(it.legendary.name + ": " + it.legendary.description);
    }
    const statRow = (label: string, value: string) =>
      `<div class="cs-row"><span>${label}</span><strong>${value}</strong></div>`;
    this.gearModal.querySelector("#charStats")!.innerHTML = `
      <div class="section-label">CHARACTER STATS</div>
      ${statRow("Max HP", String(Math.round(stats.maxHp)))}
      ${statRow("Spell Power", String(Math.round(stats.spellPower)))}
      ${statRow("Crit Chance", Math.round(stats.critChance * 100) + "%")}
      ${statRow("Cooldown Red.", Math.round(stats.cooldownReduction * 100) + "%")}
      ${statRow("Move Speed", "+" + Math.round((stats.moveSpeed / BASE_MOVE_SPEED - 1) * 100) + "%")}
      ${statRow("Fusion Damage", "+" + Math.round((stats.fusionDamage - 1) * 100) + "%")}
      ${statRow("Area Size", "+" + Math.round((stats.areaSize - 1) * 100) + "%")}
      ${statRow("Life on Kill", String(Math.round(stats.lifeOnKill)))}
      <div class="section-label">LEGENDARY EFFECTS</div>
      ${
        legs.length
          ? legs.map((l) => `<div class="leg-badge">★ ${escapeHtml(l)}</div>`).join("")
          : '<div class="cs-none">None equipped</div>'
      }
    `;

    this.gearModal.querySelector("#bagHead")!.innerHTML =
      `<span>INVENTORY (${save.bag.length})</span><span class="dust-pill">✦ ${save.arcaneDust}</span>`;

    const bagEl = this.gearModal.querySelector("#charBag")!;
    bagEl.innerHTML =
      save.bag.length === 0
        ? '<div class="empty-card">Bag is empty — farm glowing loot beams!</div>'
        : save.bag
            .map((it, idx) => {
              const col = RARITY_COLORS[it.rarity].hex;
              return `
                <button class="bag-item rarity-${it.rarity}${this.selectedBagIndex === idx ? " selected" : ""}" data-bag-idx="${idx}">
                  <span class="bag-icon">${this.slotIcon(it.slot)}</span>
                  <span class="bag-name" style="color:${col}">${escapeHtml(it.name)}</span>
                  <span class="bag-meta">T${it.tier} ${getSlotLabel(it.slot)}</span>
                </button>
              `;
            })
            .join("");

    bagEl.querySelectorAll<HTMLElement>("[data-bag-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.selectedBagIndex = Number(btn.dataset.bagIdx);
        this.selectedSlot = null;
        this.renderGearModal();
      });
    });
    this.gearModal.querySelectorAll<HTMLElement>("[data-slot]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const slot = btn.dataset.slot as GearSlot;
        this.selectedSlot = this.selectedSlot === slot ? null : slot;
        this.selectedBagIndex = null;
        this.renderGearModal();
      });
    });

    const detailActive =
      (this.selectedBagIndex !== null && Boolean(save.bag[this.selectedBagIndex])) ||
      (this.selectedSlot !== null && Boolean(save.equipped[this.selectedSlot]));
    this.gearModal.querySelector(".char-bag")?.classList.toggle("detail-active", detailActive);
    this.renderCharDetail();
    this.preview?.setGear(save.equipped);
  }

  private diffHtmlFor(candidate: GearItem, current: GearItem | null): string {
    const diffs = compareGearItems(candidate, current);
    if (diffs.length === 0) return '<div class="diff-even">Identical stats</div>';
    return diffs
      .map((d) => {
        const cls = d.delta > 0 ? "diff-up" : "diff-down";
        const arrow = d.delta > 0 ? "▲ +" : "▼ ";
        const suf = d.isPercent ? "%" : "";
        return `<div class="diff-row ${cls}"><span>${d.label}</span><span>${arrow}${d.delta}${suf}</span></div>`;
      })
      .join("");
  }

  private renderCharDetail(): void {
    const save = this.latestSave ?? this.engine.save;
    const el = this.charDetailEl;

    if (this.selectedBagIndex !== null && save.bag[this.selectedBagIndex]) {
      const idx = this.selectedBagIndex;
      const item = save.bag[idx];
      const equipped = save.equipped[item.slot];
      el.innerHTML = `
        <div class="cd-grid">
          <div><div class="card-tag">SELECTED</div>${this.renderItemCardHtml(item)}</div>
          <div><div class="card-tag">EQUIPPED (${getSlotLabel(item.slot)})</div>${
            equipped ? this.renderItemCardHtml(equipped) : '<div class="empty-card">Empty Slot</div>'
          }</div>
        </div>
        <div class="diff-box"><div class="diff-title">Stat Change if Equipped</div>${this.diffHtmlFor(item, equipped)}</div>
        <div class="btn-row">
          <button class="primary-btn" id="btnCdEquip">EQUIP</button>
          <button class="danger-btn" id="btnCdSalvage">SALVAGE (+✦${item.salvageValue})</button>
        </div>
      `;
      el.querySelector("#btnCdEquip")!.addEventListener("click", () => {
        this.engine.equipItem(item, undefined, idx);
        this.selectedBagIndex = null;
        this.selectedSlot = item.slot;
        this.renderGearModal();
      });
      el.querySelector("#btnCdSalvage")!.addEventListener("click", () => {
        this.engine.salvageItem(item, undefined, idx);
        this.selectedBagIndex = null;
        this.renderGearModal();
      });
      return;
    }

    if (this.selectedSlot) {
      const slot = this.selectedSlot;
      const it = save.equipped[slot];
      if (!it) {
        el.innerHTML = `<div class="empty-card">${getSlotLabel(slot)} slot is empty — equip something from your bag.</div>`;
        return;
      }
      el.innerHTML = `
        <div class="card-tag">EQUIPPED ${getSlotLabel(slot).toUpperCase()}</div>
        ${this.renderItemCardHtml(it)}
        <div class="btn-row">
          <button class="secondary-btn" id="btnCdUnequip">UNEQUIP TO BAG</button>
          <button class="danger-btn" id="btnCdSalvageEq">SALVAGE (+✦${it.salvageValue})</button>
        </div>
      `;
      el.querySelector("#btnCdUnequip")!.addEventListener("click", () => {
        save.equipped[slot] = null;
        save.bag.unshift(it);
        this.engine.equipRefreshAfterManualChange();
        this.renderGearModal();
      });
      el.querySelector("#btnCdSalvageEq")!.addEventListener("click", () => {
        save.equipped[slot] = null;
        save.arcaneDust += it.salvageValue;
        this.engine.equipRefreshAfterManualChange();
        this.selectedSlot = null;
        this.renderGearModal();
      });
      return;
    }

    el.innerHTML = '<div class="empty-card cd-hint">Tap a bag item to compare it with your equipped gear, or tap a slot to inspect it.</div>';
  }

  private renderItemCardHtml(item: GearItem): string {
    const r = RARITY_COLORS[item.rarity];
    const baseLabel = item.baseStatKey === "spellPower" ? "Spell Power" : "Max HP";
    const perksHtml = item.perks
      .map((p) => `<div class="perk-line">+${p.value}${p.isPercent ? "%" : ""} ${p.label}</div>`)
      .join("");
    const legHtml = item.legendary
      ? `<div class="leg-line">★ <strong>${escapeHtml(item.legendary.name)}:</strong> ${escapeHtml(item.legendary.description)}</div>`
      : "";

    return `
      <div class="item-card rarity-${item.rarity}">
        <div class="item-name" style="color:${r.hex}">${escapeHtml(item.name)}</div>
        <div class="item-sub">${r.label} ${getSlotLabel(item.slot)} · Tier ${item.tier}</div>
        <div class="item-base">+${item.baseStatValue} ${baseLabel}</div>
        ${perksHtml}
        ${legHtml}
      </div>
    `;
  }
}
