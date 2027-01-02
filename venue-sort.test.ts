import { describe, expect, test } from "bun:test";
import type { CloudWorldVenuePayload } from "gloomberb/map";
import { createDefaultConfig } from "gloomberb/types/config";
import type { HeadlessPaneContext } from "gloomberb/types/plugin";
import { mapHeadless } from "./headless";
import { DEFAULT_VENUE_SORT, filterWorldVenues, venueRefreshDelay, type VenueSort } from "./model";
import { venueList } from "./place";

const now = Date.parse("2026-12-31T19:00:00Z");

function venue(mic: string, fields: Partial<CloudWorldVenuePayload> = {}): CloudWorldVenuePayload {
  return {
    mic, name: mic, title: mic, city: "", country: "", countryCode: "", timezone: "UTC",
    latitude: 0, longitude: 0, isOpen: false, ...fields,
  };
}

const mics = (rows: CloudWorldVenuePayload[]) => rows.map((row) => row.mic);
const closedFirst: VenueSort = { columnId: "status", direction: "asc" };

describe("venue order", () => {
  test("status reverses the groups only, with unknown transitions last in each", () => {
    const rows = [
      venue("A"), venue("B", { isOpen: true }),
      venue("C", { timeToOpenSeconds: 120, timeToCloseSeconds: 1 }),
      venue("D", { isOpen: true, timeToCloseSeconds: 60, timeToOpenSeconds: 1 }),
      venue("E", { session: "pre-market", timeToOpenSeconds: 30 }),
      venue("F", { isOpen: true, timeToCloseSeconds: 10 }),
    ];
    expect(mics(filterWorldVenues(rows, "", closedFirst))).toEqual(["E", "C", "A", "F", "D", "B"]);
    expect(mics(filterWorldVenues(rows, "", { columnId: "status", direction: "desc" }))).toEqual(["F", "D", "B", "E", "C", "A"]);
    expect(mics(filterWorldVenues(rows, ""))).toEqual(["B", "D", "F", "A", "C", "E"]);
    expect(mics(rows)).toEqual(["A", "B", "C", "D", "E", "F"]);
  });

  test("resolves ties by name then MIC and refreshes at the first opening or closing", () => {
    const venues = [
      venue("B", { name: "First", timeToOpenSeconds: 5 }),
      venue("A", { name: "First", timeToOpenSeconds: 5 }),
      venue("C", { isOpen: true, timeToCloseSeconds: 3 }),
    ];
    const data = { providerId: "gloomberb-cloud" as const, checkedAt: now, refreshAt: now + 600_000, venues };
    expect(venueRefreshDelay(data, now + 500)).toBe(2_500);
    expect(venueRefreshDelay(data, now + 6_000)).toBe(30_000);
    expect(mics(filterWorldVenues(venues, "", closedFirst))).toEqual(["A", "B", "C"]);
    const refreshed = [venue("C", { timeToOpenSeconds: 10 }), venue("B", { isOpen: true }), venue("A", { timeToOpenSeconds: 20 })];
    expect(mics(filterWorldVenues(refreshed, "", closedFirst))).toEqual(["C", "A", "B"]);
  });

  test("local clocks include the date across New Year and fractional offsets", () => {
    const rows = [
      venue("A", { timezone: "Asia/Kathmandu" }), // 00:45 tomorrow
      venue("B", { timezone: "America/New_York" }), // 14:00 today
      venue("C", { timezone: "Asia/Kolkata" }), // 00:30 tomorrow
    ];
    expect(mics(filterWorldVenues(rows, "", { columnId: "time", direction: "asc" }, now))).toEqual(["B", "C", "A"]);
    expect(mics(filterWorldVenues(rows, "", { columnId: "time", direction: "desc" }, now))).toEqual(["A", "C", "B"]);
  });

  test("a daylight saving change updates clock order without new venue data", () => {
    const rows = [
      venue("A", { timezone: "America/New_York" }),
      venue("B", { timezone: "America/Caracas" }),
    ];
    const sort: VenueSort = { columnId: "time", direction: "desc" };
    const boundary = Date.parse("2026-11-01T06:00:00Z");
    expect(mics(filterWorldVenues(rows, "", sort, boundary - 1))).toEqual(["A", "B"]);
    expect(mics(filterWorldVenues(rows, "", sort, boundary))).toEqual(["B", "A"]);
  });

  test("filtering and explicit MIC or displayed venue order override proximity until cleared", () => {
    const rows = [
      venue("B", { title: "Alpha", city: "Paris" }),
      venue("A", { title: "Zulu", city: "Paris", longitude: 40, isOpen: true }),
      venue("C", { title: "Beta", city: "Rome" }),
    ];
    const place = { label: "Paris", longitude: 0, latitude: 0, zoom: 5 };
    const list = (sort: VenueSort) => mics(venueList(rows, " PARIS ", place, sort, now));
    expect(list({ columnId: "mic", direction: "asc" })).toEqual(["A", "B"]);
    expect(list({ columnId: "mic", direction: "desc" })).toEqual(["B", "A"]);
    expect(list({ columnId: "name", direction: "asc" })).toEqual(["B", "A"]);
    expect(list({ columnId: "name", direction: "desc" })).toEqual(["A", "B"]);
    expect(list(DEFAULT_VENUE_SORT)).toEqual(["B", "A"]);
  });
});

test("MAP venues sorts matching rows before --limit and keeps the default without --sort", async () => {
  const venues = [
    venue("A", { country: "Canada", isOpen: true }),
    venue("B", { country: "Canada", timeToOpenSeconds: 3600 }),
    venue("C", { country: "Canada", timeToOpenSeconds: 60 }),
    venue("D", { country: "Mexico", timeToOpenSeconds: 1 }),
  ];
  const context = {
    config: createDefaultConfig(":memory:"),
    signal: new AbortController().signal,
    apiClient: {
      geo: async () => ({ layers: [] }),
      getCloudWorldVenues: async () => ({ data: { venues, checkedAt: Date.now() } }),
    },
  } as unknown as HeadlessPaneContext;
  const report = async (options: Record<string, string>, argument = "venues") => {
    const result = await mapHeadless.load({
      argument, rawArgument: argument, symbols: [], options: { query: "Canada", limit: 1, ...options },
    }, context);
    return result.rows.map((row) => row.mic);
  };
  expect(await report({})).toEqual(["A"]);
  expect(await report({ sort: "status" })).toEqual(["C"]);
  expect(await report({ sort: "status", order: "desc" })).toEqual(["A"]);
  await expect(report({ sort: "status" }, "ports")).rejects.toThrow("MAP venues");
  await expect(report({ order: "desc" })).rejects.toThrow("--sort");
});
