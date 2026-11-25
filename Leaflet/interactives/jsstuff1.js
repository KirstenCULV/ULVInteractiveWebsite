// Define the 4 corners of the campus
const campusCorners = [
  [34.09874, -117.77514], // South-West (A St & Arrow Hwy)
  [34.10098, -117.77453], // North-West (A St & Bonita Ave)
  [34.09926, -117.76670], // North-East (F St & Bonita Ave)
  [34.09702, -117.76731]  // South-East (F St & Arrow Hwy)
];

// Restrict the boundaries of the map (A Street to F Street, Arrow to Bonita)
const campusBounds = L.latLngBounds(campusCorners);

let map = L.map('map', {
  maxBounds: campusBounds,
  maxBoundsViscosity: 1.0
});

map.fitBounds(campusBounds);
map.setMinZoom(map.getBoundsZoom(campusBounds));

// custom top pane for mask layer
map.createPane('maskPane');
map.getPane('maskPane').style.zIndex = 650; // Higher than overlays (400) and markers (600)
map.getPane('maskPane').style.pointerEvents = 'none'; // Allows clicks to pass through

// mask to cover extras
const worldOuter = [
  [-90, -180],
  [-90, 180],
  [90, 180],
  [90, -180]
];

L.polygon([worldOuter, campusCorners], {
  pane: 'maskPane',
  color: '#333333',       // Clean border line along A St, F St, Arrow Hwy, & Bonita Ave
  weight: 2,
  fillColor: '#098fff',   // Solid white mask
  fillOpacity: 0.1,
  interactive: false
}).addTo(map);

L.tileLayer('https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png?key=cb1_5dph_1_ad0b2903757414686daa170c', {
      attribution: '&copy; <a href="https://openstreetmap.org">OpenStreetMap</a> contributors &copy; <a href="https://carto.com">CARTO</a>',
      subdomains: 'abcd',
  maxZoom: 19,
  bounds: campusBounds
}).addTo(map);

// Create a LayerGroup to hold all GeoJSON layers
let geojsonGroup = L.layerGroup().addTo(map);

const files = ['assets/Backfill.json', 
  'assets/Basemap.json', 
  'assets/Points.json', 
  'assets/Roads.json', 
  'assets/OtherRoads.json'];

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

// only include the GeoJSON features within the campus bounds
function InsideCampus(feature) {
  const tempLayer = L.geoJSON(feature);
  return campusBounds.intersects(tempLayer.getBounds());
}

  function loadGeoJSON(backfillData, basemapData, pointsData, roadsData, otherroadsData) {
  // Convert each dataset into a Leaflet GeoJSON layer (ordered bottom-to-top)
  const geojsonOptions = { filter: InsideCampus };
 
  const basemapLayer = L.geoJSON(basemapData, geojsonOptions);
  const backfillLayer = L.geoJSON(backfillData, geojsonOptions);
  const otherRoadsLayer = L.geoJSON(otherroadsData, geojsonOptions);
  const roadsLayer = L.geoJSON(roadsData, geojsonOptions);
  const pointsLayer = L.geoJSON(pointsData, geojsonOptions);

  // Add all layers to the LayerGroup at once
  geojsonGroup
    .addLayer(basemapLayer)
    .addLayer(backfillLayer)
    .addLayer(otherRoadsLayer)
    .addLayer(roadsLayer)
    .addLayer(pointsLayer);

  // Add a toggle menu in the top-right corner
  const overlays = {
    "Basemap": basemapLayer,
    "Backfill": backfillLayer,
    "Other Roads": otherRoadsLayer,
    "Roads": roadsLayer,
    "Points": pointsLayer
  };
  L.control.layers(null, overlays).addTo(map);
}

map.on('click', function(e) {
  console.log(`[${e.latlng.lat.toFixed(5)}, ${e.latlng.lng.toFixed(5)}]`);
});

