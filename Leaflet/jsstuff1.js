let map = L.map('map').setView([34.099876404530924, -117.77198153949894], 15);

L.tileLayer('https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png?key=cb1_5dph_1_ad0b2903757414686daa170c', {
      attribution: '&copy; <a href="https://openstreetmap.org">OpenStreetMap</a> contributors &copy; <a href="https://carto.com">CARTO</a>',
      subdomains: 'abcd',
      maxZoom: 19
    }).addTo(map);

// Create a LayerGroup to hold all GeoJSON layers
let geojsonGroup = L.layerGroup().addTo(map);

const files = ['Backfill.json', 'Basemap.json', 'Points.json', 'Roads.json', 'OtherRoads.json'];

Promise.all(
  files.map(file =>
    fetch(file).then(response => {
      if (!response.ok) {
        throw new Error(`HTTP error loading ${file}! Status: ${response.status}`);
      }
      return response.json();
    })
  )
)
  .then(([backfillData, basemapData, pointsData, roadsData, otherroadsData]) => {
    loadGeoJSON(backfillData, basemapData, pointsData, roadsData, otherroadsData);
  })
  .catch(error => console.error('Error fetching data:', error));

function loadGeoJSON(backfillData, basemapData, pointsData, roadsData, otherroadsData) {
  // Convert each dataset into a Leaflet GeoJSON layer (ordered bottom-to-top)
  const basemapLayer = L.geoJSON(basemapData);
  const backfillLayer = L.geoJSON(backfillData);
  const otherRoadsLayer = L.geoJSON(otherroadsData);
  const roadsLayer = L.geoJSON(roadsData);
  const pointsLayer = L.geoJSON(pointsData);

  // Add all layers to the LayerGroup at once
  geojsonGroup
    .addLayer(basemapLayer)
    .addLayer(backfillLayer)
    .addLayer(otherRoadsLayer)
    .addLayer(roadsLayer)
    .addLayer(pointsLayer);

  // Optional: Add a toggle menu in the top-right corner
  const overlays = {
    "Basemap": basemapLayer,
    "Backfill": backfillLayer,
    "Other Roads": otherRoadsLayer,
    "Roads": roadsLayer,
    "Points": pointsLayer
  };
  L.control.layers(null, overlays).addTo(map);
}
