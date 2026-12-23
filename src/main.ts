import "./style.css";
import { DungeonEngine } from "./game/engine";
import { GameUI } from "./game/ui";

const app = document.getElementById("app")!;

let ui!: GameUI;

const engine = new DungeonEngine(app, {
  onHudUpdate: (hud) => ui?.onHudUpdate(hud),
  onComboBanner: (fusion) => ui?.onComboBanner(fusion),
  onFloatingText: (x, y, text, color, big) => ui?.onFloatingText(x, y, text, color, big),
  onInspectLoot: (lootId, item) => ui?.openCompareModal(item, lootId),
  onToggleGear: () => ui?.toggleGearModal(),
  onSaveChanged: (save, stats) => ui?.onSaveChanged(save, stats),
});

ui = new GameUI(app, engine);
ui.onSaveChanged(engine.save, engine.stats);
