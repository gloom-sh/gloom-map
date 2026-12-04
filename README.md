# gloom-map

World Map plugin (`MAP`) for [Gloomberb](https://github.com/gloom-sh/gloomberb).

Shows global trading venues with live open/closed session timers alongside geospatial layers (vessels, shipping chokepoints, ports, pipelines, energy fields, LNG terminals, airports, and local layers registered by other plugins via `gloomberb/map`). Runs in the terminal, desktop app, web app, and CLI (`gloom fn MAP`).

## Install

```sh
gloom install gloom-sh/gloom-map
```

## Development

```sh
bun install
ln -s /path/to/gloomberb node_modules/gloomberb
ln -s /path/to/gloomberb/node_modules/react node_modules/react
bun run typecheck
bun test
```

## Basemap data

Coastlines, borders, and country labels under `natural-earth/` are generated from [Natural Earth](https://www.naturalearthdata.com/) public domain datasets (`1:50m` world and `1:10m` detail tiles). Regenerate with `bun run map:data`.

## License

MIT
