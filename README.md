# Six great treks in 3D

Topographic maps of six treks that you can turn, walk and light yourself.

- Everest Base Camp, Annapurna Circuit, Kedarkantha, Inca Trail, Kilimanjaro and Tour du Mont Blanc
- Hold the sun or moon and move it across the sky to change the time of day
- Each stop and peak opens a short popup
- "Walk the trail" follows the path, and the elevation profile can be dragged

## Run it

There is no build step. Serve the folder with any static server:

```bash
python3 -m http.server 4173
```

Then open http://localhost:4173.

## Files

- `index.html`, `style.css`: the page
- `app.js`: camera, sky, walking, popups and the trek chooser
- `shaders.js`: terrain, sky and light
- `treks/`: the words, stops and view for each trek
- `data/`: heights, rivers and trail for each trek, plus small previews

## Data

- Trails, rivers and places: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL
- Heights for Everest and Annapurna: [Copernicus DEM GLO-30](https://spacedata.copernicus.eu/collections/copernicus-digital-elevation-model), © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA
- Heights for the others: [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/)

Heights are stretched to make the land easier to read, and trail lengths are measured from the map. Not for navigation.
