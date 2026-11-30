// Define the 4 corners of the campus (University of La Verne)
const campusCorners = [
  [34.09930, -117.77739], // South-West (A St & Arrow Hwy)
  [34.10312, -117.77578], // North-West (A St & Bonita Ave)
  [34.10058, -117.76605], // North-East (F St & Bonita Ave)
  [34.09667, -117.76753]  // South-East (F St & Arrow Hwy)
];

// Restrict the boundaries of the map (A Street to F Street, Arrow to Bonita)
const campusBounds = L.latLngBounds(campusCorners);

// Map building names to one or more categories
const buildingCategories = {
  "Abraham Campus Center": ["Academic & Administrative"],
  "Arts and Communcations Building": ["Academic & Administrative"],
  "Barkley Building and Annex": ["Academic & Administrative"],
  "Cogley Builidng" : ["Academic & Administrative"],
  "College of Business and Public Management": ["Academic & Administrative"],
  "Cultural & Natural History Collections": ["Academic & Administrative"],  
  "Dr. Marvin and Marie Snell Building": ["Academic & Administrative"],
  "ELS Language Center": ["Academic & Administrative"],
  "Enrollment Management": ["Academic & Administrative"],
  "Founders Hall": ["Academic & Administrative"],
  "Hanawalt House ": ["Academic & Administrative"],
  "Hoover Hall": ["Academic & Administrative"],
  "Landis Academic Center": ["Academic & Administrative"],
  "Leo Hall": ["Academic & Administrative"],
  "Mainiero Hall": ["Academic & Administrative"],
  "Miller Hall": ["Academic & Administrative"],
  "Music Annex": ["Academic & Administrative"],
  "Robert & Margaret Cogley Building": ["Academic & Administrative"],
  "University Advancements": ["Academic & Administrative"],
  "University Central Services": ["Academic & Administrative"],
  "Wilson Library": ["Academic & Administrative"],  
  "Woody Hall": ["Academic & Administrative"],

  "Ann and Steve Morhan Auditorium": ["Arts/Performance Venues"],
  "Dailey Theatre": ["Arts/Performance Venues"],
  "Harris Art Gallery": ["Arts/Performance Venues"],
  "Irene Carlson Gallery of Photography": ["Arts/Performance Venues"],
  "Jane Dibbell Cabaret": ["Arts/Performance Venues"],

  "Randall Lewis Center for Well-Being and Research": ["Academics & Adminstrative", "Athletics Facilities"],
  "Ortmayer Atheltics Complex": ["Athletics Facilities"],
  "Sports Science & Athletics Pavilion": ["Athletics Facilities"],

  "Barbara's Place": ["Dining"],
  "The Spot": ["Dining"],

  "Police & Fire Station": ["Emergency Services"],

  "Parking Structure": ["Parking"],
  "Lot A": ["Parking"],
  "Lot B": ["Parking"],
  "Lot C": ["Parking"],
  "Lot D": ["Parking"],
  "Lot E": ["Parking"],
  "Lot F": ["Parking"],
  "Lot G": ["Parking"],
  "Lot H": ["Parking"],
  "Lot H1": ["Parking"],
  "Lot H2": ["Parking"],
  "Lot I": ["Parking"],
  "Lot J": ["Parking"],
  "Lot K": ["Parking"],
  "Lot L": ["Parking"],
  "Lot M": ["Parking"],
  "Lot N": ["Parking"],
  "Lot O": ["Parking"],
  "Lot P": ["Parking"],
  "La Verne Public Parking Lot": ["Parking"],

  "Citrus Hall Courtyard": ["Points of Interest"],
  "Fasnacht Court": ["Points of Interest"],
  "Jaeger House": ["Points of Interest"],
  "Johnson Family Plaza": ["Points of Interest"],
  "Leo Park": ["Points of Interest"],
  "Mainiero Square": ["Points of Interest"],
  "Sneaky Park": ["Points of Interest"],
  "The Rock": ["Points of Interest"],
  "University Quad": ["Points of Interest"],

  "Citrus Hall": ["Residence Halls"],
  "Oaks Hall": ["Residence Halls"],
  "Vista La Verne": ["Residence Halls"],

  "Accessibility Services": ["Student Services"],
  "Campus Store": ["Student Services"],
  "Center for Veteran Students ": ["Student Services"],
  "Counseling and Psychological Services": ["Student Services"],
  "Student Health Center": ["Student Services"],
  "Ludwick Center for Spirituality, Cultural Understanding, and Community Engagement": ["Student Services"],

};

// Helper to parse address tags out of QGIS's "other_tags" string
function extractAddress(props) {
  if (props.addr) return props.addr;
  if (!props.other_tags) return "N/A";

  const numMatch = props.other_tags.match(/"addr:housenumber"=>"([^"]+)"/);
  const streetMatch = props.other_tags.match(/"addr:street"=>"([^"]+)"/);

  if (numMatch && streetMatch) return `${numMatch[1]} ${streetMatch[1]}`;
  if (streetMatch) return streetMatch[1];
  return "N/A";
}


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

  // Helper to get an array of categories for any feature
  const getCategories = (feature) => {
    const name = feature.properties.name;
    if (buildingCategories[name]) return buildingCategories[name];
    if (feature.properties.category) {
      return Array.isArray(feature.properties.category)
        ? feature.properties.category
        : [feature.properties.category];
    }
    return ["Campus Buildings"];
  };

  // 1. Filter locations by name, parsed address, or category
  const filteredLocations = locationList.filter(({ feature }) => {
    if (!feature.properties || !feature.properties.name) return false;
    if (!query) return true;

    const nameMatch = feature.properties.name.toLowerCase().includes(query);
    const addrMatch = extractAddress(feature.properties).toLowerCase().includes(query);
    const catMatch = getCategories(feature).some(cat => cat.toLowerCase().includes(query));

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

  // 2. Group matching locations into each of their categories
  const groupedCategories = {};

  filteredLocations.forEach((item) => {
    getCategories(item.feature).forEach((categoryName) => {
      if (!groupedCategories[categoryName]) {
        groupedCategories[categoryName] = [];
      }
      groupedCategories[categoryName].push(item);
    });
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
      const infoDiv = document.createElement("div");
      const a = document.createElement("a");
      const p = document.createElement("p");

      div.classList.add("location-style");
      div.style.display = "flex";
      div.style.justifyContent = "space-between";
      div.style.alignItems = "center";
      div.style.gap = "8px";

      infoDiv.style.flex = "1";

      a.innerText = feature.properties.name;
      a.href = "#";

      // Highlight building polygon and show name tooltip when hovering over sidebar item
      div.addEventListener("mouseenter", () => {
        if (layer) {
          layer.setStyle({ opacity: 1, fillOpacity: 0.45 });
          layer.bringToFront();
          layer.openTooltip();
        } else if (marker) {
          marker.openTooltip();
        }
      });

      div.addEventListener("mouseleave", () => {
        if (layer) {
          layer.setStyle({ opacity: 0, fillOpacity: 0 });
          layer.closeTooltip();
        } else if (marker) {
          marker.closeTooltip();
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
      p.appendChild(document.createTextNode(extractAddress(feature.properties)));

      infoDiv.appendChild(a);
      infoDiv.appendChild(p);
      div.appendChild(infoDiv);

      // Add Directions button next to the location name and address
      if (latlng) {
        const dirBtn = document.createElement("a");
        dirBtn.href = `https://google.com/maps/dir/?api=1&destination=${latlng.lat},${latlng.lng}&travelmode=walking`;
        dirBtn.target = "_blank";
        dirBtn.rel = "noopener noreferrer";
        dirBtn.classList.add("directions-btn");
        dirBtn.title = `Get walking directions to ${feature.properties.name}`;
        dirBtn.setAttribute("aria-label", `Get walking directions to ${feature.properties.name}`);
        dirBtn.innerHTML = `
          <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
            <path d="M21.71 11.29l-9-9a.996.996 0 00-1.41 0l-9 9a.996.996 0 000 1.41l9 9c.39.39 1.02.39 1.41 0l9-9a.996.996 0 000-1.41zM14 14.5V12h-4v3H8v-4c0-.55.45-1 1-1h5V7.5l3.5 3.5-3.5 3.5z"/>
          </svg>
        `;


        dirBtn.addEventListener("click", (e) => {
          e.stopPropagation();
        });

        div.appendChild(dirBtn);
      }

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

  // 1. Polygon / MultiPolygon buildings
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

        // Show building name tooltip on hover
        layer.bindTooltip(feature.properties.name, {
          sticky: true,
          direction: 'top',
          opacity: 0.95
        });

        const latlng = layer.getBounds().getCenter();
        const marker = L.marker(latlng)
          .bindPopup(feature.properties.name)
          .bindTooltip(feature.properties.name, { direction: 'top' });

        buildingMarkersLayer.addLayer(marker);
        campusBuildings.push({ feature, latlng, marker, layer });
      }

      // Highlight building and show name when hovered over on the map
      layer.on({
        mouseover: () => {
          layer.setStyle({ opacity: 1, fillOpacity: 0.45 });
          layer.bringToFront();
          layer.openTooltip();
        },
        mouseout: () => {
          buildingsLayer.resetStyle(layer);
          layer.closeTooltip();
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
        marker.bindTooltip(feature.properties.name, { direction: 'top' });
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
  map.on('overlayadd', function () {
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

  // Add a Home button directly beneath the layers toggle
  const HomeControl = L.Control.extend({
    options: {
      position: 'topright'
    },

    onAdd: function (map) {
      const container = L.DomUtil.create('div', 'leaflet-bar leaflet-control');
      const button = L.DomUtil.create('a', '', container);

      button.href = '#';
      button.title = 'Return to Campus View';
      button.setAttribute('role', 'button');
      button.setAttribute('aria-label', 'Return to Campus View');
      button.style.display = 'flex';
      button.style.alignItems = 'center';
      button.style.justifyContent = 'center';
      button.style.width = '44px';
      button.style.height = '44px';

      button.innerHTML = `
        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
          <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/>
        </svg>
      `;

      L.DomEvent.disableClickPropagation(container);
      L.DomEvent.on(button, 'click', function (e) {
        L.DomEvent.preventDefault(e);
        map.closePopup();
        map.flyToBounds(campusBounds, { duration: 0.8 });
      });

      return container;
    }
  });

  map.addControl(new HomeControl());
}

