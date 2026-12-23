import "./style.css";
import { DungeonEngine } from "./game/engine";
import { GameUI } from "./game/ui";

const app = document.getElementById("app")!;

let ui!: GameUI;

const engine = new DungeonEngine(app, {
  onHudUpdate: (hud) => ui?.onHudUpdate(hud),
  onComboBanner: (fusion, isCoop) => ui?.onComboBanner(fusion, isCoop),
  onFloatingText: (x, y, text, color, big) => ui?.onFloatingText(x, y, text, color, big),
  onBuddySpeech: (x, y, text) => ui?.onBuddySpeech(x, y, text),
  onInspectLoot: (lootId, item) => ui?.openCompareModal(item, lootId),
  onToggleGear: () => ui?.toggleGearModal(),
  onTogglePause: () => ui?.togglePause(),
  onSaveChanged: (save, stats) => ui?.onSaveChanged(save, stats),
});

ui = new GameUI(app, engine);
ui.onSaveChanged(engine.save, engine.stats);

// Read-only debug snapshot for automated verification (pause freeze checks).
(window as unknown as { __cryptfall: () => Record<string, unknown> }).__cryptfall = () => engine.getDebugSnapshot();
