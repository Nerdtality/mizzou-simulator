<p align="center"><a href="https://mizzousimulator.com/"><img src="docs/showcase.png" alt="Mizzou Simulator on desktop and mobile: an aerial view over Francis Quadrangle toward Jesse Hall, and a tiger character walking past Jesse Hall"></a></p>

# Mizzou Simulator

Walk, bike, skate, drive or fly across Mizzou and downtown Columbia, MO. The world is built from OpenStreetMap and USGS lidar, drawn in a comic-ink PS1 style, with live weather, seasons and a day/night cycle. You can play solo or with whoever else is on campus.

**▶ Play at [mizzousimulator.com](https://mizzousimulator.com/)**. It works on desktop and on phones, which get a touch joystick.

## Controls

| Key | Action |
| --- | --- |
| WASD | Move |
| Shift | Run |
| Space | Jump |
| B / K | Bike / skateboard |
| E | Sit, ride, or drive (your tiger-striped cars are in the parking lots) |
| F | Fly |
| M | Map |

## Run it locally

There is no build step or package install.

```sh
npx wrangler dev          # full site with multiplayer (Cloudflare Worker + Durable Object)
python3 -m http.server    # static preview, no multiplayer
```

To deploy, run `npx wrangler deploy`.

## How it's built

- **`index.html`**: the whole client, using a vendored [three.js](https://threejs.org/) r159.
- **`campus.json`**: the world data (terrain height grid, building footprints, roads, trees and more), which is turned into geometry at load.
- **`worker/`**: a Cloudflare Worker that serves the site, plus a `Room` Durable Object that relays multiplayer presence and chat.

## Credits

- Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL). `campus.json` is a derivative database, also released under the ODbL.
- Terrain and building heights come from the [USGS 3D Elevation Program](https://www.usgs.gov/3d-elevation-program) (public domain).
- Weather data comes from [Open-Meteo](https://open-meteo.com/) (CC BY 4.0).
- Loading screen art: A. Ruger, *Bird's eye view of the city of Columbia, Missouri*, 1869, Library of Congress (public domain).

See [LICENSE-DATA.txt](LICENSE-DATA.txt) for full data, asset and software credits.
