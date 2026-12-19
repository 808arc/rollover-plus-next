// Trail: tab, ribbon icon and commands.
import { SelfStudyGraphView, VIEW_TYPE_GRAPH } from "./graph-view";
import { buildGraph, invalidateGraph } from "./graph-data";
import { isoOf } from "./defaults";

export const withGraph = (Base) => class extends Base {
  invalidateGraph() { invalidateGraph(this.state); }

  registerGraph() {
    this.registerView(VIEW_TYPE_GRAPH, (leaf) => new SelfStudyGraphView(leaf, this));
    this.syncRibbon();
    // The ids keep their first name, or hotkeys set by users would be lost.
    const command = (id, name, fn, icon) => this.addCommand({
      id, name, ...(icon && { icon }),
      checkCallback: (checking) => {
        if (!this.settings.graphView) return false;
        if (!checking) void fn();
        return true;
      },
    });
    command("open-self-study-graph", "Open Trail", () => this.openGraph(), "git-fork");
    command("trail-history", "Go back to an earlier Trail", () => this.chooseVersion());
    command("export-self-study-graph", "Export Trail (JSON)", () => this.exportGraph());
  }

  syncRibbon() {
    if (this.settings.graphView) this.ribbonEl ||= this.addRibbonIcon("git-fork", "Open Trail", () => void this.openGraph());
    else {
      this.ribbonEl?.remove();
      this.ribbonEl = null;
    }
  }

  async openGraph() {
    const { workspace } = this.app;
    let [leaf] = workspace.getLeavesOfType(VIEW_TYPE_GRAPH);
    if (!leaf) {
      leaf = workspace.getLeaf("tab");
      await leaf.setViewState({ type: VIEW_TYPE_GRAPH, active: true });
    }
    workspace.revealLeaf(leaf);
  }

  refreshGraph() {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_GRAPH)) leaf.view?.refresh?.();
  }

  exportGraph() {
    return this.writeExport(`trail-${isoOf()}.json`, buildGraph(this.state));
  }
};
