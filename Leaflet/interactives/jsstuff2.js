// Define the 4 corners of the campus
const campusCorners = [
  [34.09930, -117.77739], // South-West (A St & Arrow Hwy)
  [34.10312, -117.77578], // North-West (A St & Bonita Ave)
  [34.10058, -117.76605], // North-East (F St & Bonita Ave)
  [34.09667, -117.76753]  // South-East (F St & Arrow Hwy)
];

// Restrict the boundaries of the map (A Street to F Street, Arrow to Bonita)
const campusBounds = L.latLngBounds(campusCorners);

let map = L.map('map', {
  maxBounds: campusBounds,
  maxBoundsViscosity: 1.0,
  maxZoom: 28
});

map.fitBounds(campusBounds);
map.setMinZoom(map.getBoundsZoom(campusBounds, true) - 1);

// custom top pane for mask layer
map.createPane('maskPane');
map.getPane('maskPane').style.zIndex = 650; // Higher than overlays (400) and markers (600)
map.getPane('maskPane').style.pointerEvents = 'none'; // Allows clicks to pass through

// mask to cover extras
const worldOuter = [
  [33.0, -119.0],
  [35.0, -119.0],
  [35.0, -116.0],
  [33.0, -116.0]
];

L.polygon([worldOuter, campusCorners], {
  pane: 'maskPane',
  color: '#333333',       // Clean border line along A St, F St, Arrow Hwy, & Bonita Ave
  weight: 2,
  fillColor: '#0c572e',   // Solid white mask
  fillOpacity: 0.8,
  fillRule: 'evenodd',
  interactive: false
}).addTo(map);

L.tileLayer('https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png?key=cb1_5dph_1_ad0b2903757414686daa170c', {
      attribution: '&copy; <a href="https://openstreetmap.org">OpenStreetMap</a> contributors &copy; <a href="https://carto.com">CARTO</a>',
      subdomains: 'abcd',
      maxNativeZoom: 18, 
      maxZoom: 28,
}).addTo(map);

// Create a LayerGroup to hold all GeoJSON layers
let geojsonGroup = L.layerGroup().addTo(map);

const files = [
  'assets/Backfill.json', 
  'assets/Basemap.json', 
  'assets/Points.json', 
  'assets/Roads.json', 
  'assets/OtherRoads.json'
];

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
  if (!feature.geometry) return false;

  // modifier for simpler point checking (change later if name change)
  if (feature.geometry.type == 'Point') {
    const [lng, lat] = feature.geometry.coordinates;
    return campusBounds.contains([lat, lng]);
  }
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

  // lock the stacking order of the layers (change later)
  map.on('overlayadd', function() {
    if (map.hasLayer(backfillLayer)) backfillLayer.bringToBack();
    if (map.hasLayer(basemapLayer)) basemapLayer.bringToBack();
    if (map.hasLayer(otherRoadsLayer)) otherRoadsLayer.bringToFront();
    if (map.hasLayer(roadsLayer)) roadsLayer.bringToFront();
    
    pointsLayer.eachLayer(layer => {
      if (typeof layer.bringToFront === 'function') {
        layer.bringToFront();
      }
    });
  });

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
