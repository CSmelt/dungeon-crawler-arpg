import { DungeonEngine } from "./engine";
import { compareGearItems, GEAR_SLOTS, getSlotLabel } from "./loot";
import {
  ELEMENT_COLORS,
  FUSION_INFO,
  FusionId,
  GearItem,
  getFusionForPair,
  HudSnapshot,
  PlayerStats,
  RARITY_COLORS,
  SaveData,
  SpellId,
} from "./types";

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return m + ":" + (s < 10 ? "0" : "") + s;
}

export class GameUI {
  private root: HTMLElement;
  private engine: DungeonEngine;
  private latestHud: HudSnapshot | null = null;
  private latestSave: SaveData | null = null;
  private latestStats: PlayerStats | null = null;

  private touchMode = false;
  private gearOpen = false;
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
          <button class="icon-btn" id="btnGear" title="Gear &amp; Bag (I)">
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
          <span class="spell-key">1 / LMB</span>
          <span class="spell-name">Fireball</span>
          <span class="fuse-tag hidden"></span>
          <div class="cd-overlay"></div>
        </button>
        <button class="spell-btn lightning" data-spell="lightning">
          <span class="spell-key">2 / RMB</span>
          <span class="spell-name">Arc Bolt</span>
          <span class="fuse-tag hidden"></span>
          <div class="cd-overlay"></div>
        </button>
        <button class="spell-btn frost" data-spell="frost">
          <span class="spell-key">3 / Q</span>
          <span class="spell-name">Frost Lance</span>
          <span class="fuse-tag hidden"></span>
          <div class="cd-overlay"></div>
        </button>
        <button class="spell-btn dodge" data-action="dodge">
          <span class="spell-key">SPACE</span>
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
              <span class="t-title">FIRE</span>
              <span class="fuse-tag hidden"></span>
              <div class="cd-overlay"></div>
            </button>
            <button class="t-btn lightning" data-spell="lightning">
              <span class="t-title">BOLT</span>
              <span class="fuse-tag hidden"></span>
              <div class="cd-overlay"></div>
            </button>
            <button class="t-btn frost" data-spell="frost">
              <span class="t-title">FROST</span>
              <span class="fuse-tag hidden"></span>
              <div class="cd-overlay"></div>
            </button>
            <button class="t-btn dodge" data-action="dodge">
              <span class="t-title">DODGE</span>
              <div class="cd-overlay"></div>
            </button>
          </div>
        </div>
      </div>

      <div class="overlay" id="titleOverlay">
        <div class="panel title-panel">
          <div class="eyebrow">CO-OP CHAOS ARPG · MILESTONE 2</div>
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

      <div class="overlay hidden" id="gearModal">
        <div class="panel modal-panel wide">
          <div class="modal-header">
            <h3>GEAR &amp; BAG</h3>
            <button class="close-btn" id="btnCloseGear">✕</button>
          </div>
          <div id="gearBody"></div>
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
    this.btnTouch.addEventListener("click", () => {
      this.touchMode = !this.touchMode;
      this.applyTouchMode();
    });
    this.btnMute.addEventListener("click", () => {
      const next = !this.engine.save.muted;
      this.engine.setMuted(next);
      this.btnMute.textContent = next ? "Muted" : "SFX";
      this.btnMute.classList.toggle("active", next);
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
    this.btnMute.textContent = save.muted ? "Muted" : "SFX";
    this.btnMute.classList.toggle("active", save.muted);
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

    this.titleOverlay.classList.toggle("hidden", hud.state !== "title");
    if (hud.state === "victory" && !this.gearOpen && !this.inspectContext) {
      this.victoryOverlay.classList.remove("hidden");
      this.victoryMetaEl.textContent =
        "Tier " + hud.tier + " cleared in " + formatTime(hud.runTime) + " · Tier " + (hud.tier + 1) + " unlocked!";
      this.btnNextTier.textContent = "ENTER TIER " + (hud.tier + 1);
    } else if (hud.state !== "victory") {
      this.victoryOverlay.classList.add("hidden");
    }

    if (hud.state === "defeat" && !this.gearOpen && !this.inspectContext) {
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
    this.victoryOverlay.classList.add("hidden");
    this.compareModal.classList.remove("hidden");
    this.engine.setUiBlocksCombat(true);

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
    this.compareModal.classList.add("hidden");
    if (!this.gearOpen) this.engine.setUiBlocksCombat(false);
    if (this.gearOpen) this.renderGearModal();
  }

  public toggleGearModal(): void {
    if (this.gearOpen) this.closeGearModal();
    else this.openGearModal();
  }

  public openGearModal(): void {
    this.gearOpen = true;
    this.victoryOverlay.classList.add("hidden");
    this.defeatOverlay.classList.add("hidden");
    this.gearModal.classList.remove("hidden");
    this.engine.setUiBlocksCombat(true);
    this.renderGearModal();
  }

  public closeGearModal(): void {
    this.gearOpen = false;
    this.gearModal.classList.add("hidden");
    if (!this.inspectContext) this.engine.setUiBlocksCombat(false);
  }

  private renderGearModal(): void {
    const save = this.latestSave ?? this.engine.save;
    const stats = this.latestStats ?? this.engine.stats;

    const equippedHtml = GEAR_SLOTS.map((slot) => {
      const it = save.equipped[slot];
      return `
        <div class="slot-box">
          <div class="slot-title">${getSlotLabel(slot)}</div>
          ${it ? this.renderItemCardHtml(it) : '<div class="empty-card">Empty Slot</div>'}
        </div>
      `;
    }).join("");

    const bagHtml =
      save.bag.length === 0
        ? '<div class="empty-card">Bag is empty — defeat enemies and bosses to farm loot beams!</div>'
        : save.bag
            .map((it, idx) => {
              const col = RARITY_COLORS[it.rarity].hex;
              return `
                <button class="bag-item rarity-${it.rarity}" data-bag-idx="${idx}">
                  <span class="bag-name" style="color:${col}">${escapeHtml(it.name)}</span>
                  <span class="bag-meta">T${it.tier} ${getSlotLabel(it.slot)} · +${it.baseStatValue} ${it.baseStatKey === "spellPower" ? "SP" : "HP"}</span>
                </button>
              `;
            })
            .join("");

    this.gearBody.innerHTML = `
      <div class="stats-strip">
        <div><span>Spell Power</span><strong>${Math.round(stats.spellPower)}</strong></div>
        <div><span>Max HP</span><strong>${Math.round(stats.maxHp)}</strong></div>
        <div><span>Crit</span><strong>${Math.round(stats.critChance * 100)}%</strong></div>
        <div><span>CDR</span><strong>${Math.round(stats.cooldownReduction * 100)}%</strong></div>
        <div><span>Fusion Dmg</span><strong>+${Math.round((stats.fusionDamage - 1) * 100)}%</strong></div>
        <div><span>Area</span><strong>+${Math.round((stats.areaSize - 1) * 100)}%</strong></div>
        <div><span>Speed</span><strong>+${Math.round((stats.moveSpeed - 1) * 100)}%</strong></div>
        <div><span>Life/Kill</span><strong>${Math.round(stats.lifeOnKill)}</strong></div>
      </div>
      <div class="section-label">EQUIPPED (4 SLOTS)</div>
      <div class="equipped-grid">${equippedHtml}</div>
      <div class="section-label">BAG (${save.bag.length}) — Tap an item to Compare / Equip / Salvage</div>
      <div class="bag-grid">${bagHtml}</div>
    `;

    this.gearBody.querySelectorAll<HTMLElement>("[data-bag-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.bagIdx);
        const item = save.bag[idx];
        if (item) this.openCompareModal(item, undefined, idx);
      });
    });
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
