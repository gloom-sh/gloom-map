import { peekGeoCatalog } from "gloomberb/map";
import type { GloomPlugin } from "gloomberb/types/plugin";
import { mapHeadless } from "./headless";
import { buildMapSettingsDef, groupTitle, MAP_PRESET_OPTIONS, parseMapPreset } from "./layers";
import { WORLD_VENUE_MAP_PANE_ID, WorldVenueMapPane } from "./pane";
import { mapHomeArea, paneWithoutHomeArea } from "./place";
import { mapFollowsTicker } from "./scope";

/** The home area a share is checked against, read from the running app's config. */
let currentHomeArea = (): string => "";

const worldMapPlugin: GloomPlugin = {
  id: "world-map",
  name: "World Map",
  version: "1.0.0",
  description: "Interactive world map with trading venues, market hours, and geospatial layers.",
  targets: ["cli", "tui", "desktop", "web"],
  hosts: [],
  setup: (ctx) => {
    currentHomeArea = () => mapHomeArea(ctx.getConfig());
  },
  dispose: () => {
    currentHomeArea = () => "";
  },
  panes: [
    {
      id: WORLD_VENUE_MAP_PANE_ID,
      name: "World Map",
      icon: "M",
      component: WorldVenueMapPane,
      defaultPosition: "right",
      defaultMode: "floating",
      defaultFloatingSize: { width: 124, height: 36 },
      shareItem: { ticker: true, argument: true },
      tickerFollower: mapFollowsTicker,
      portableShare: { prepare: (pane) => paneWithoutHomeArea(pane, currentHomeArea()) },
      settings: (context) => buildMapSettingsDef(context.settings, peekGeoCatalog()?.layers),
    },
  ],
  paneTemplates: [
    {
      id: "world-venue-map-pane",
      paneId: WORLD_VENUE_MAP_PANE_ID,
      label: "World Map",
      description: "A world map with trading venues and their hours; ships, ports, energy, airports and plugin facilities as layers.",
      keywords: [
        "world", "map", "globe", "countries", "venue", "venues", "exchange", "mic", "market hours", "open markets",
        "ships", "ship", "vessels", "vessel", "shipping", "ais", "ports", "port", "chokepoints", "pipelines",
        "airports", "energy", "facilities", "data centers", "fabs", "layers",
      ],
      shortcut: {
        prefix: "MAP",
        argPlaceholder: "layers [place or lat,lon]",
        argKind: "text",
        argOnlySelects: true,
        argOptional: true,
        argOptions: () => MAP_PRESET_OPTIONS,
      },
      headless: mapHeadless,
      createInstance: (_context, options) => {
        const preset = parseMapPreset(options?.arg ?? options?.values?.layers, peekGeoCatalog()?.layers);
        const place = preset?.place;
        if (!preset) return { placement: "floating" };
        return {
          title: `${preset.layers.length ? `Map · ${preset.layers.map(groupTitle).join(", ")}` : "Map · Venues"}${place ? ` · ${place}` : ""}`,
          placement: "floating",
          settings: { layers: preset.layers, venues: preset.venues, ...(place ? { place } : {}) },
        };
      },
    },
  ],
};

export default worldMapPlugin;
