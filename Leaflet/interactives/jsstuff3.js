// Define the 4 corners of the campus (University of La Verne)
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
  color: '#097C29',       // Clean border line along A St, F St, Arrow Hwy, & Bonita Ave
  weight: 1,
  fillColor: '#c4b7ce',   // mask
  fillOpacity: 0.97,
  fillRule: 'evenodd',
  interactive: false
}).addTo(map);

L.tileLayer('https://api.maptiler.com/maps/satellite/{z}/{x}/{y}.jpg?key=5tmzuI8ZPUoJEOtOPfDV', {
  tileSize: 512,
  zoomOffset: -1,
  minZoom: 1,
  maxNativeZoom: 20, 
  maxZoom: 28,       
  attribution: '<a href="https://maptiler.com" target="_blank">&copy; MapTiler</a> <a href="https://openstreetmap.org" target="_blank">&copy; OpenStreetMap contributors</a>',
  crossOrigin: true
}).addTo(map);

const files = [
  'assets/Backfill.json',
  'assets/Roads.json',
  'assets/OtherRoads.json',
  'assets/Buildings.json'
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
  .then(([backfillData, roadsData, otherroadsData, buildingsData]) => {
    loadGeoJSON(backfillData, roadsData, otherroadsData, buildingsData);
  })
  .catch(error => console.error('Error fetching data:', error));

// only include the GeoJSON features within the campus bounds
function InsideCampus(feature) {
  if (!feature.geometry) return false;

  if (feature.geometry.type === 'Point') {
    const [lng, lat] = feature.geometry.coordinates;
    return campusBounds.contains([lat, lng]);
  }
  const tempLayer = L.geoJSON(feature);
  return campusBounds.intersects(tempLayer.getBounds());
}

// Group buildings by category and render interactive collapsible headers
function generateList(locationList) {
  const ul = document.querySelector(".list");
  ul.innerHTML = "";

  // 1. Group locations into categories
  const groupedCategories = {};

  locationList.forEach((item) => {
    const { feature, latlng, marker } = item;
    if (!feature.properties || !feature.properties.name) return;

    // Reads 'category' from Buildings.json properties, or defaults to 'Campus Buildings'
    const categoryName = feature.properties.category || "Campus Buildings";

    if (!groupedCategories[categoryName]) {
      groupedCategories[categoryName] = [];
    }
    groupedCategories[categoryName].push({ feature, latlng, marker });
  });

  // 2. Render each category with an interactive collapsible header
  Object.keys(groupedCategories).sort().forEach((categoryName, index) => {
    const locations = groupedCategories[categoryName];

    // Sort locations alphabetically within each category
    locations.sort((a, b) => a.feature.properties.name.localeCompare(b.feature.properties.name));

    const categoryLi = document.createElement("li");
    categoryLi.classList.add("category-group");

    // Collapsible Header Button
    const headerBtn = document.createElement("button");
    headerBtn.type = "button";
    headerBtn.classList.add("category-header");
    const isExpanded = index === 0; // First category open by default
    headerBtn.setAttribute("aria-expanded", isExpanded);

    headerBtn.innerHTML = `
      <span class="category-title">${categoryName} <span class="category-count">(${locations.length})</span></span>
      <span class="chevron" aria-hidden="true">▼</span>
    `;


    const subUl = document.createElement("ul");
    subUl.classList.add("category-items");
    if (isExpanded) subUl.classList.add("open");

    locations.forEach(({ feature, latlng, marker }) => {
      const li = document.createElement("li");
      const div = document.createElement("div");
      const a = document.createElement("a");
      const p = document.createElement("p");

      div.classList.add("location-style");
      a.innerText = feature.properties.name;
      a.href = "#";

      a.addEventListener("click", (e) => {
        e.preventDefault();
        if (latlng) {
          map.flyTo(latlng, 19, { duration: 1.0 });
        }
        if (marker) {
          marker.openPopup();
        }
      });

      const addressLabel = document.createElement("strong");
      addressLabel.innerText = "Address: ";

      p.appendChild(addressLabel);
      p.appendChild(document.createTextNode(feature.properties.addr || "N/A"));

      div.appendChild(a);
      div.appendChild(p);
      li.appendChild(div);
      subUl.appendChild(li);
    });

    // Toggle collapse/expand on header click
    headerBtn.addEventListener("click", () => {
      const currentlyOpen = headerBtn.getAttribute("aria-expanded") === "true";
      headerBtn.setAttribute("aria-expanded", !currentlyOpen);
      subUl.classList.toggle("open");
    });

    categoryLi.appendChild(headerBtn);
    categoryLi.appendChild(subUl);
    ul.appendChild(categoryLi);
  });
}

function loadGeoJSON(backfillData, roadsData, otherroadsData, buildingsData) {
  const geojsonOptions = {
    filter: InsideCampus,
    onEachFeature: (feature, layer) => {
      if (feature.properties && feature.properties.name) {
        layer.bindPopup(feature.properties.name);
      }
    }
  };

  const backfillLayer = L.geoJSON(backfillData, {
    ...geojsonOptions,
    style: {
      color: '#097C29',
      weight: 2,
      opacity: 0.3,
      fillColor: '#097c2ae3',
      fillOpacity: 0.2
    }
  }).addTo(map);

  const otherRoadsLayer = L.geoJSON(otherroadsData, { 
    ...geojsonOptions,
    style: {
      color: '#097C29',
      opacity: 0.3
    }
  }).addTo(map);

  // Fixed: uses roadsData instead of otherroadsData
  const roadsLayer = L.geoJSON(roadsData, { 
    ...geojsonOptions,
    style: {
      color: '#097C29',
      opacity: 0.3
    }
  }).addTo(map);
    
  const buildingMarkersLayer = L.layerGroup().addTo(map);
  const campusBuildings = [];

  const buildingsLayer = L.geoJSON(buildingsData, {
    filter: feature => InsideCampus(feature) && feature.geometry.type === 'MultiPolygon',
    onEachFeature: (feature, layer) => {
      if (feature.properties && feature.properties.name) {
        const center = layer.getBounds().getCenter();
        layer.bindPopup(feature.properties.name);
        const marker = L.marker(center).bindPopup(feature.properties.name);
        buildingMarkersLayer.addLayer(marker);
        campusBuildings.push({ feature, latlng: center, marker });
      }
    }
  }).addTo(map);

  L.geoJSON(buildingsData, {
    filter: feature => InsideCampus(feature) && feature.geometry.type === 'Point',
    pointToLayer: (feature, latlng) => {
      const marker = L.marker(latlng);
      if (feature.properties && feature.properties.name) {
        marker.bindPopup(feature.properties.name);
        campusBuildings.push({ feature, latlng, marker });
      }
      buildingMarkersLayer.addLayer(marker);
      return marker;
    }
  });

  generateList(campusBuildings);

  // lock the stacking order of the layers
  map.on('overlayadd', function() {
    if (map.hasLayer(backfillLayer)) backfillLayer.bringToBack();
    if (map.hasLayer(otherRoadsLayer)) otherRoadsLayer.bringToFront();
    if (map.hasLayer(roadsLayer)) roadsLayer.bringToFront();
    if (map.hasLayer(buildingsLayer)) buildingsLayer.bringToFront();
  });

  // Add a toggle menu in the top-right corner
  const overlays = {
    "Backfill": backfillLayer,
    "Other Roads": otherRoadsLayer,
    "Roads": roadsLayer,
    "Buildings": buildingsLayer,
    "Building Markers": buildingMarkersLayer
  };
  L.control.layers(null, overlays).addTo(map);
}
