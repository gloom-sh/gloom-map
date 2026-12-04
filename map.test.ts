import { describe, expect, test } from "bun:test";
import { createDefaultConfig, type PaneInstanceConfig } from "gloomberb/types/config";
import worldMapPlugin from "./index";
import { basemapLevel, loadCountryLabels, loadWorldBasemap } from "./basemap";
import { parseMapPreset } from "./layers";
import { projectWorldPoint, unprojectWorldPoint } from "./model";
import { mapHomeArea, paneWithoutHomeArea } from "./place";

describe("gloom-map", () => {
  test("exports stable plugin and pane identifiers for layout compatibility", () => {
    expect(worldMapPlugin.id).toBe("world-map");
    expect(worldMapPlugin.targets).toEqual(["cli", "tui", "desktop", "web"]);
    expect(worldMapPlugin.panes?.map((pane) => pane.id)).toEqual(["world-venue-map"]);
    expect(worldMapPlugin.paneTemplates?.map((template) => template.id)).toEqual(["world-venue-map-pane"]);
  });

  test("mapHomeArea reads world-map config and falls back to legacy market-overview config", () => {
    const base = createDefaultConfig(":memory:");
    expect(mapHomeArea(base)).toBe("");

    const legacy = {
      ...base,
      pluginConfig: { "market-overview": { mapHomeArea: " Singapore " } },
    };
    expect(mapHomeArea(legacy)).toBe("Singapore");

    const migrated = {
      ...base,
      pluginConfig: {
        "market-overview": { mapHomeArea: "Singapore" },
        "world-map": { mapHomeArea: "Tokyo" },
      },
    };
    expect(mapHomeArea(migrated)).toBe("Tokyo");

    const cleared = {
      ...base,
      pluginConfig: {
        "market-overview": { mapHomeArea: "Singapore" },
        "world-map": { mapHomeArea: "" },
      },
    };
    expect(mapHomeArea(cleared)).toBe("");
  });

  test("paneWithoutHomeArea removes home area from settings and title while keeping typed places", () => {
    const saved: PaneInstanceConfig = {
      instanceId: "world-venue-map:1",
      paneId: "world-venue-map",
      title: "Map · Ships · 51.5,-0.1",
      settings: { layers: ["ships"], venues: false, place: "51.5,-0.1" },
    };
    expect(paneWithoutHomeArea(saved, "51.5,-0.1")).toEqual({
      instanceId: "world-venue-map:1",
      paneId: "world-venue-map",
      title: "Map · Ships",
      settings: { layers: ["ships"], venues: false },
    });
    const typed: PaneInstanceConfig = { ...saved, title: "Map · Air · Sydney", settings: { place: "Sydney" } };
    expect(paneWithoutHomeArea(typed, "London")).toBe(typed);
  });

  test("projectWorldPoint and unprojectWorldPoint round-trip coordinates", () => {
    const viewport = { zoom: 4, centerLongitude: 100, centerLatitude: 10 };
    const point = projectWorldPoint(103.85, 1.29, 200, 100, 1, viewport);
    const back = unprojectWorldPoint(point.x, point.y, 200, 100, 1, viewport);
    expect(back.longitude).toBeCloseTo(103.85, 3);
    expect(back.latitude).toBeCloseTo(1.29, 3);
  });

  test("parseMapPreset extracts layer tokens and trailing place", () => {
    const preset = parseMapPreset("ships Singapore");
    expect(preset?.layers).toEqual(["ships"]);
    expect(preset?.place).toBe("Singapore");
  });

  test("basemap chunks load dynamically", async () => {
    expect(basemapLevel(10)).toBe("world");
    expect(basemapLevel(40)).toBe("detail");
    const [world, labels] = await Promise.all([loadWorldBasemap(), loadCountryLabels()]);
    expect(world.land.length).toBeGreaterThan(1000);
    expect(labels.length).toBeGreaterThan(50);
  });
});
