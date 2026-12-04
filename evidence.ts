import { useRemoteUiNode } from "gloomberb/react";
import type { GeoLayerState } from "./feed";

const SETTLED = new Set<GeoLayerState["phase"]>(["ready", "unavailable", "zoom", "locked", "error"]);

export function useWorldMapEvidence(
  tokens: readonly string[],
  states: readonly GeoLayerState[],
  tableRows: number,
  tableLoading: boolean,
) {
  useRemoteUiNode({
    role: "chart-data",
    label: "Rendered world map layers",
    getMetadata: () => {
      const layers = states.map((state) => ({
        id: state.layer.id,
        phase: state.phase,
        features: state.features.length,
        clusters: state.clusters.length,
      }));
      const complete = !tableLoading && states.every((state) => SETTLED.has(state.phase) && !state.loading);
      return {
        kind: "world-map",
        version: 1,
        complete,
        ready: complete,
        plottedValueCount: layers.reduce((sum, layer) => sum + layer.features + layer.clusters, 0) + tableRows,
        tokens: [...tokens],
        layers,
        tableRows,
      };
    },
  });
}
