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

// Custom top pane for mask layer
map.createPane('maskPane');
map.getPane('maskPane').style.zIndex = 650; // Higher than overlays (400) and markers (600)
map.getPane('maskPane').style.pointerEvents = 'none'; // Allows clicks to pass through

// Mask to cover area outside campus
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
  fillColor: '#796e6f',   // Mask color previous color #c4b7ce
  fillOpacity: 0.97,
  fillRule: 'evenodd',
  interactive: false
}).addTo(map);

// MapTiler Satellite Tile Layer 
L.tileLayer('https://api.maptiler.com/tiles/satellite-v2/{z}/{x}/{y}.jpg?key=5tmzuI8ZPUoJEOtOPfDV', {
  tileSize: 512,
  zoomOffset: -1,
  minZoom: 1,
  maxNativeZoom: 20, 
  maxZoom: 28,       
  attribution: '<a href="https://maptiler.com" target="_blank">&copy; MapTiler</a> <a href="https://openstreetmap.org" target="_blank">&copy; OpenStreetMap contributors</a>',
  crossOrigin: true
}).addTo(map);

// Store all loaded campus buildings so the search bar can re-filter them
let allCampusBuildings = [];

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

// Only include the GeoJSON features within the campus bounds
function InsideCampus(feature) {
  if (!feature.geometry) return false;

  if (feature.geometry.type === 'Point') {
    const [lng, lat] = feature.geometry.coordinates;
    return campusBounds.contains([lat, lng]);
  }
  const tempLayer = L.geoJSON(feature);
  return campusBounds.intersects(tempLayer.getBounds());
}

// Group buildings by category, filter by search term, and render collapsible headers
function generateList(locationList, searchTerm = "") {
  const ul = document.querySelector(".list");
  if (!ul) return;
  ul.innerHTML = "";

  const query = searchTerm.trim().toLowerCase();

  // 1. Filter locations by name, address, or category if a search term exists
  const filteredLocations = locationList.filter(({ feature }) => {
    if (!feature.properties || !feature.properties.name) return false;
    if (!query) return true;

    const nameMatch = feature.properties.name.toLowerCase().includes(query);
    const addrMatch = (feature.properties.addr || "").toLowerCase().includes(query);
    const catMatch = (feature.properties.category || "").toLowerCase().includes(query);
    return nameMatch || addrMatch || catMatch;
  });

  // Show message if nothing matches
  if (filteredLocations.length === 0) {
    const emptyLi = document.createElement("li");
    emptyLi.classList.add("no-results");
    emptyLi.textContent = `No campus places found matching "${searchTerm}".`;
    ul.appendChild(emptyLi);
    return;
  }

  // 2. Group matching locations by category
  const groupedCategories = {};

  filteredLocations.forEach((item) => {
    const categoryName = item.feature.properties.category || "Campus Buildings";
    if (!groupedCategories[categoryName]) {
      groupedCategories[categoryName] = [];
    }
    groupedCategories[categoryName].push(item);
  });

  // 3. Render each category with an interactive collapsible header
  Object.keys(groupedCategories).sort().forEach((categoryName, index) => {
    const locations = groupedCategories[categoryName];

    // Sort locations alphabetically within each category
    locations.sort((a, b) => a.feature.properties.name.localeCompare(b.feature.properties.name));

    const categoryLi = document.createElement("li");
    categoryLi.classList.add("category-group");

    // Auto-expand all matching categories when searching; otherwise open only the first category
    const isExpanded = query.length > 0 ? true : index === 0;

    const headerBtn = document.createElement("button");
    headerBtn.type = "button";
    headerBtn.classList.add("category-header");
    headerBtn.setAttribute("aria-expanded", isExpanded);

    headerBtn.innerHTML = `
      <span class="category-title">${categoryName} <span class="category-count">(${locations.length})</span></span>
      <span class="chevron" aria-hidden="true">▼</span>
    `;

    const subUl = document.createElement("ul");
    subUl.classList.add("category-items");
    if (isExpanded) subUl.classList.add("open");

    locations.forEach(({ feature, latlng, marker, layer }) => {
      const li = document.createElement("li");
      const div = document.createElement("div");
      const a = document.createElement("a");
      const p = document.createElement("p");

      div.classList.add("location-style");
      a.innerText = feature.properties.name;
      a.href = "#";

      // Highlight building polygon on map when hovering over the sidebar item
      div.addEventListener("mouseenter", () => {
        if (layer) {
          layer.setStyle({ opacity: 1, fillOpacity: 0.45 });
          layer.bringToFront();
        }
      });

      div.addEventListener("mouseleave", () => {
        if (layer) {
          layer.setStyle({ opacity: 0, fillOpacity: 0 });
        }
      });

      // Fly to building and open popup when clicked in sidebar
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


// Listen for typing in the search bar
const searchInput = document.getElementById("campus-search");
if (searchInput) {
  searchInput.addEventListener("input", (e) => {
    generateList(allCampusBuildings, e.target.value);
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
      opacity: 0,
      fillColor: '#097c2ae3',
      fillOpacity: 0
    }
  }).addTo(map);

  const otherRoadsLayer = L.geoJSON(otherroadsData, { 
    ...geojsonOptions,
    style: {
      color: '#097C29',
      opacity: 0
    }
  }).addTo(map);

  const roadsLayer = L.geoJSON(roadsData, { 
    ...geojsonOptions,
    style: {
      color: '#097C29',
      opacity: 0
    }
  }).addTo(map);
    
  const buildingMarkersLayer = L.layerGroup().addTo(map);
 
  const campusBuildings = [];

    const buildingsLayer = L.geoJSON(buildingsData, {
    filter: feature => InsideCampus(feature) && feature.geometry.type !== 'Point',
    style: {
      color: '#097C29',
      weight: 2,
      opacity: 0,           // Hidden by default
      fillColor: '#097C29',
      fillOpacity: 0        // Hidden by default
    },
    onEachFeature: (feature, layer) => {
      if (feature.properties && feature.properties.name) {
        layer.bindPopup(feature.properties.name);

        // Create center marker and add to sidebar list (including polygon layer)
        const latlng = layer.getBounds().getCenter();
        const marker = L.marker(latlng).bindPopup(feature.properties.name);
        buildingMarkersLayer.addLayer(marker);
        campusBuildings.push({ feature, latlng, marker, layer });
      }

      // Highlight building when hovered over on the map
      layer.on({
        mouseover: () => {
          layer.setStyle({ opacity: 1, fillOpacity: 0.45 });
          layer.bringToFront();
        },
        mouseout: () => {
          buildingsLayer.resetStyle(layer);
        }
      });
    }
  }).addTo(map);


  // 2. Fallback for any standalone Point buildings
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

  // Save globally for live search and build initial list
  allCampusBuildings = campusBuildings;
  generateList(allCampusBuildings);
  // Lock the stacking order of the layers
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
