/**
 * POLARIS-AI - Antarctic Tactical Polar Map & Iceberg Navigation System
 * Handles Leaflet cartography, iceberg drift layers, route plotting, and tactical radar HUD.
 */

const POLAR_MAP = (() => {
  let map = null;
  let shipMarker = null;
  let shipRangeCircle = null;
  let icebergLayerGroup = null;
  let stationLayerGroup = null;
  let routeLayerGroup = null;
  let waypointLayerGroup = null;

  let currentRoutePoints = [];
  let currentRoutes = {
    eco: [],
    direct: [],
    safety: []
  };

  let radarCanvas = null;
  let radarCtx = null;
  let radarAngle = 0;
  let radarAnimId = null;

  /**
   * Initialize Leaflet map centered on the Antarctic Peninsula & Drake Passage
   */
  function init(mapContainerId, radarCanvasId) {
    if (typeof L === 'undefined') {
      console.error('Leaflet library is not loaded');
      return;
    }

    // Default center: Drake Passage / Antarctic Peninsula
    map = L.map(mapContainerId, {
      center: [-64.5, -60.0],
      zoom: 5,
      minZoom: 3,
      maxZoom: 10,
      zoomControl: false
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    // Dark-themed nautical cartographic basemap (CartoDB DarkMatter)
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap contributors &copy; CARTO | POLARIS Polar Maritime',
      subdomains: 'abcd',
      maxZoom: 19
    }).addTo(map);

    // Create layer groups
    stationLayerGroup = L.layerGroup().addTo(map);
    icebergLayerGroup = L.layerGroup().addTo(map);
    routeLayerGroup = L.layerGroup().addTo(map);
    waypointLayerGroup = L.layerGroup().addTo(map);

    renderStations();
    renderIcebergs();
    initRadar(radarCanvasId);

    // Click on map to add custom waypoint
    map.on('click', e => {
      if (window.POLAR_APP && window.POLAR_APP.isWaypointEditMode) {
        addCustomWaypoint(e.latlng.lat, e.latlng.lng);
      }
    });

    return map;
  }

  /**
   * Render Antarctic research stations and gateway ports
   */
  function renderStations() {
    stationLayerGroup.clearLayers();
    const stations = POLAR_DATA.stations;

    stations.forEach(st => {
      const isPort = st.type === 'port';
      const iconHtml = `
        <div class="station-pin ${isPort ? 'port-pin' : 'base-pin'}">
          <span class="pin-symbol">${isPort ? '⚓' : '🏢'}</span>
          <span class="pin-label">${st.name.split(' (')[0]}</span>
        </div>
      `;

      const customIcon = L.divIcon({
        className: 'custom-station-icon',
        html: iconHtml,
        iconSize: [110, 30],
        iconAnchor: [55, 15]
      });

      const marker = L.marker([st.lat, st.lng], { icon: customIcon });
      marker.bindPopup(`
        <div class="polar-popup">
          <div class="popup-title">${st.name}</div>
          <div class="popup-sub">${st.country} • ${isPort ? 'Departure Gateway' : 'Research Station'}</div>
          <div class="popup-coords">Lat: ${st.lat.toFixed(4)}°, Lng: ${st.lng.toFixed(4)}°</div>
          <button class="popup-action-btn" onclick="POLAR_MAP.setRouteEndpoint('${st.id}')">Set Destination</button>
        </div>
      `);
      stationLayerGroup.addLayer(marker);
    });
  }

  /**
   * Render dynamic icebergs with hazard exclusion buffers and drift vectors
   */
  function renderIcebergs() {
    icebergLayerGroup.clearLayers();
    const icebergs = POLAR_DATA.icebergs;

    icebergs.forEach(berg => {
      // Hazard perimeter circle
      const hazardColor = berg.danger_level === 'CRITICAL' ? '#ef4444' : berg.danger_level === 'HIGH' ? '#f59e0b' : '#38bdf8';
      const radiusMeters = berg.hazard_radius_nm * 1852;

      const circle = L.circle([berg.lat, berg.lng], {
        radius: radiusMeters,
        color: hazardColor,
        weight: 1.5,
        dashArray: '4, 4',
        fillColor: hazardColor,
        fillOpacity: 0.12
      });

      // Iceberg icon with rotation based on drift heading
      const bergIconHtml = `
        <div class="iceberg-marker ${berg.type}">
          <div class="berg-body" style="transform: rotate(${berg.drift_heading_deg}deg)">
            <span class="berg-icon">▲</span>
          </div>
          <span class="berg-name">${berg.name.split(' (')[0]}</span>
        </div>
      `;

      const bergIcon = L.divIcon({
        className: 'custom-berg-icon',
        html: bergIconHtml,
        iconSize: [120, 40],
        iconAnchor: [60, 20]
      });

      const marker = L.marker([berg.lat, berg.lng], { icon: bergIcon });

      marker.bindPopup(`
        <div class="polar-popup">
          <div class="popup-title text-iceberg">${berg.name}</div>
          <div class="popup-badge danger-${berg.danger_level.toLowerCase()}">THREAT: ${berg.danger_level}</div>
          <p class="text-xs text-slate-300 mt-1">${berg.description}</p>
          <div class="popup-grid">
            <div><span class="lbl">Length:</span> ${berg.length_km} km</div>
            <div><span class="lbl">Area:</span> ${berg.area_sqkm} km²</div>
            <div><span class="lbl">Drift Speed:</span> ${berg.drift_speed_knots} kts</div>
            <div><span class="lbl">Heading:</span> ${berg.drift_heading_deg}°</div>
            <div><span class="lbl">Hazard Zone:</span> ${berg.hazard_radius_nm} NM</div>
            <div><span class="lbl">Sensor:</span> ${berg.detected_by}</div>
          </div>
        </div>
      `);

      // Drift vector line
      const toRad = deg => (deg * Math.PI) / 180;
      const vectorLenDeg = (berg.drift_speed_knots * 24 * 0.0166) * 1.5; // 24-hr projected drift
      const endLat = berg.lat + vectorLenDeg * Math.cos(toRad(berg.drift_heading_deg));
      const endLng = berg.lng + vectorLenDeg * Math.sin(toRad(berg.drift_heading_deg)) / Math.cos(toRad(berg.lat));

      const driftLine = L.polyline([[berg.lat, berg.lng], [endLat, endLng]], {
        color: hazardColor,
        weight: 2,
        opacity: 0.8,
        dashArray: '3, 6'
      });

      icebergLayerGroup.addLayer(circle);
      icebergLayerGroup.addLayer(driftLine);
      icebergLayerGroup.addLayer(marker);
    });
  }

  /**
   * Set ship position and heading on the map
   */
  function updateShipMarker(lat, lng, heading = 0, speed = 12) {
    if (!map) return;

    const shipIconHtml = `
      <div class="ship-marker-container" style="transform: rotate(${heading}deg)">
        <div class="ship-glow-pulse"></div>
        <div class="ship-hull">🚢</div>
      </div>
    `;

    const shipIcon = L.divIcon({
      className: 'custom-ship-icon',
      html: shipIconHtml,
      iconSize: [40, 40],
      iconAnchor: [20, 20]
    });

    if (!shipMarker) {
      shipMarker = L.marker([lat, lng], { icon: shipIcon, zIndexOffset: 1000 }).addTo(map);
      shipRangeCircle = L.circle([lat, lng], {
        radius: 24 * 1852, // 24 NM radar horizon
        color: '#00f0ff',
        weight: 1,
        fillColor: '#00f0ff',
        fillOpacity: 0.04,
        dashArray: '2, 6'
      }).addTo(map);
    } else {
      shipMarker.setLatLng([lat, lng]);
      shipMarker.setIcon(shipIcon);
      shipRangeCircle.setLatLng([lat, lng]);
    }
  }

  /**
   * Plot comparative routes: Eco-AI route, Direct route, and Safety route
   */
  function plotRoutes(originCoords, destCoords, selectedProfile = 'eco') {
    routeLayerGroup.clearLayers();

    // 1. Direct Great Circle route (straight line between origin and dest)
    const directPoints = generateGreatCircleWaypoints(originCoords, destCoords, 10);
    currentRoutes.direct = directPoints;

    // 2. Eco-Optimized route (curves around the densest icepack in Weddell/Drake, stays in leads)
    const ecoWaypoints = calculateEcoWaypoints(originCoords, destCoords);
    currentRoutes.eco = ecoWaypoints;

    // 3. Safety route (generous offshore arc around all iceberg drift zones)
    const safetyWaypoints = calculateSafetyWaypoints(originCoords, destCoords);
    currentRoutes.safety = safetyWaypoints;

    // Render all routes with distinct colors
    // Direct route (Red/Amber)
    const directLine = L.polyline(directPoints, {
      color: '#f97316',
      weight: 3,
      opacity: 0.7,
      dashArray: '8, 8'
    }).bindTooltip('Direct Route (High Ice Resistance & Hazard)', { sticky: true });
    routeLayerGroup.addLayer(directLine);

    // Safety route (Yellow)
    const safetyLine = L.polyline(safetyWaypoints, {
      color: '#eab308',
      weight: 3,
      opacity: 0.7,
      dashArray: '4, 8'
    }).bindTooltip('Safety Route (Maximum Ice Clearance, Longer Transit)', { sticky: true });
    routeLayerGroup.addLayer(safetyLine);

    // Eco-AI Route (Bright Cyan glowing line)
    const ecoLine = L.polyline(ecoWaypoints, {
      color: '#00f0ff',
      weight: 4,
      opacity: 0.95
    }).bindTooltip('AI Eco-Route (Minimum Fuel Burn & Optimal Leads)', { sticky: true });
    routeLayerGroup.addLayer(ecoLine);

    // Zoom to fit routes
    const allCoords = [...directPoints, ...ecoWaypoints, ...safetyWaypoints];
    map.fitBounds(L.latLngBounds(allCoords).pad(0.1));

    return {
      eco: ecoWaypoints,
      direct: directPoints,
      safety: safetyWaypoints
    };
  }

  /**
   * Generates intermediate points between two coordinates
   */
  function generateGreatCircleWaypoints(p1, p2, segments = 10) {
    const points = [];
    for (let i = 0; i <= segments; i++) {
      const frac = i / segments;
      const lat = p1.lat + (p2.lat - p1.lat) * frac;
      const lng = p1.lng + (p2.lng - p1.lng) * frac;
      points.push([lat, lng]);
    }
    return points;
  }

  /**
   * Generates AI Eco route avoiding mega icebergs and heavy pack ice
   */
  function calculateEcoWaypoints(p1, p2) {
    // Intelligent detour through Bransfield Strait or Antarctic leads
    const midLat = (p1.lat + p2.lat) / 2;
    const midLng = (p1.lng + p2.lng) / 2;

    // If transiting Ushuaia to Palmer / Rothera
    if (p1.lat > -58 && p2.lat < -63) {
      return [
        [p1.lat, p1.lng],
        [-56.2, -66.8], // Cape Horn lee
        [-59.5, -64.2], // West Drake lead
        [-62.4, -62.0], // South Shetland channel
        [-63.8, -63.5], // Gerlache Strait entrance
        [p2.lat, p2.lng]
      ];
    } else if (p2.lat < -70) {
      // Ross Sea route to McMurdo
      return [
        [p1.lat, p1.lng],
        [-52.0, 155.0],
        [-62.0, 168.0],
        [-70.5, 175.0],
        [-74.2, 172.0],
        [p2.lat, p2.lng]
      ];
    } else {
      // General slight bow curvature to avoid center drift
      return [
        [p1.lat, p1.lng],
        [p1.lat + (p2.lat - p1.lat) * 0.33, p1.lng + (p2.lng - p1.lng) * 0.33 - 1.5],
        [p1.lat + (p2.lat - p1.lat) * 0.66, p1.lng + (p2.lng - p1.lng) * 0.66 - 2.0],
        [p2.lat, p2.lng]
      ];
    }
  }

  /**
   * Generates Safety route with wide clearance
   */
  function calculateSafetyWaypoints(p1, p2) {
    if (p1.lat > -58 && p2.lat < -63) {
      return [
        [p1.lat, p1.lng],
        [-56.5, -69.0],
        [-60.5, -67.5],
        [-63.2, -65.5],
        [-64.2, -64.8],
        [p2.lat, p2.lng]
      ];
    }
    return [
      [p1.lat, p1.lng],
      [p1.lat + (p2.lat - p1.lat) * 0.5, p1.lng + (p2.lng - p1.lng) * 0.5 - 3.5],
      [p2.lat, p2.lng]
    ];
  }

  /**
   * Custom waypoint placement
   */
  function addCustomWaypoint(lat, lng) {
    const pt = [lat, lng];
    currentRoutePoints.push(pt);

    const marker = L.circleMarker(pt, {
      radius: 6,
      color: '#10b981',
      fillColor: '#00f0ff',
      fillOpacity: 0.9
    }).bindPopup(`Waypoint ${currentRoutePoints.length}: [${lat.toFixed(3)}, ${lng.toFixed(3)}]`);

    waypointLayerGroup.addLayer(marker);

    if (currentRoutePoints.length > 1) {
      const line = L.polyline(currentRoutePoints, {
        color: '#10b981',
        weight: 3,
        dashArray: '3, 5'
      });
      waypointLayerGroup.addLayer(line);
    }
  }

  function clearCustomWaypoints() {
    currentRoutePoints = [];
    waypointLayerGroup.clearLayers();
  }

  function setRouteEndpoint(stationId) {
    if (window.POLAR_APP) {
      window.POLAR_APP.setDestination(stationId);
    }
  }

  /**
   * Interactive Polar Radar HUD Canvas
   */
  function initRadar(canvasId) {
    radarCanvas = document.getElementById(canvasId);
    if (!radarCanvas) return;
    radarCtx = radarCanvas.getContext('2d');

    function drawRadar() {
      const width = radarCanvas.width;
      const height = radarCanvas.height;
      const cx = width / 2;
      const cy = height / 2;
      const maxR = Math.min(cx, cy) - 10;

      // Clear with fading trail
      radarCtx.fillStyle = 'rgba(8, 18, 32, 0.2)';
      radarCtx.fillRect(0, 0, width, height);

      // Range rings
      radarCtx.strokeStyle = 'rgba(0, 240, 255, 0.25)';
      radarCtx.lineWidth = 1;
      for (let r = 1; r <= 3; r++) {
        radarCtx.beginPath();
        radarCtx.arc(cx, cy, (maxR / 3) * r, 0, Math.PI * 2);
        radarCtx.stroke();
      }

      // Crosshairs
      radarCtx.beginPath();
      radarCtx.moveTo(cx - maxR, cy);
      radarCtx.lineTo(cx + maxR, cy);
      radarCtx.moveTo(cx, cy - maxR);
      radarCtx.lineTo(cx, cy + maxR);
      radarCtx.stroke();

      // Range labels (8, 16, 24 NM)
      radarCtx.fillStyle = 'rgba(0, 240, 255, 0.6)';
      radarCtx.font = '10px monospace';
      radarCtx.fillText('8 NM', cx + 5, cy - (maxR / 3) + 12);
      radarCtx.fillText('16 NM', cx + 5, cy - (maxR / 3) * 2 + 12);
      radarCtx.fillText('24 NM', cx + 5, cy - maxR + 12);

      // Sweep line
      radarAngle += 0.035;
      if (radarAngle > Math.PI * 2) {
        radarAngle -= Math.PI * 2;
        if (POLAR_AUDIO) {
          POLAR_AUDIO.playSonarPing();
        }
      }

      const sweepX = cx + maxR * Math.cos(radarAngle);
      const sweepY = cy + maxR * Math.sin(radarAngle);

      // Sweep gradient sector
      const grad = radarCtx.createRadialGradient(cx, cy, 0, cx, cy, maxR);
      grad.addColorStop(0, 'rgba(0, 240, 255, 0.3)');
      grad.addColorStop(1, 'rgba(0, 240, 255, 0.0)');

      radarCtx.save();
      radarCtx.beginPath();
      radarCtx.moveTo(cx, cy);
      radarCtx.arc(cx, cy, maxR, radarAngle - 0.4, radarAngle);
      radarCtx.closePath();
      radarCtx.fillStyle = 'rgba(0, 240, 255, 0.12)';
      radarCtx.fill();
      radarCtx.restore();

      // Sweep ray
      radarCtx.strokeStyle = '#00f0ff';
      radarCtx.lineWidth = 1.5;
      radarCtx.beginPath();
      radarCtx.moveTo(cx, cy);
      radarCtx.lineTo(sweepX, sweepY);
      radarCtx.stroke();

      // Center ship blip
      radarCtx.fillStyle = '#10b981';
      radarCtx.beginPath();
      radarCtx.arc(cx, cy, 3.5, 0, Math.PI * 2);
      radarCtx.fill();

      // Draw simulated radar contacts (icebergs nearby)
      if (window.POLAR_APP && window.POLAR_APP.radarContacts) {
        window.POLAR_APP.radarContacts.forEach(contact => {
          const distNorm = Math.min(1.0, contact.distance_nm / 24);
          const contactR = distNorm * maxR;
          const contactAng = ((contact.bearing - 90) * Math.PI) / 180;
          const bx = cx + contactR * Math.cos(contactAng);
          const by = cy + contactR * Math.sin(contactAng);

          // Calculate angular difference to sweep
          let angDiff = Math.abs(radarAngle - contactAng);
          while (angDiff > Math.PI) angDiff = Math.abs(angDiff - Math.PI * 2);

          const isIlluminated = angDiff < 0.25;

          radarCtx.fillStyle = isIlluminated ? '#ff0055' : 'rgba(255, 100, 100, 0.4)';
          radarCtx.beginPath();
          radarCtx.arc(bx, by, isIlluminated ? 4 : 2.5, 0, Math.PI * 2);
          radarCtx.fill();

          if (isIlluminated && contact.distance_nm < 12) {
            radarCtx.fillStyle = '#ffffff';
            radarCtx.font = '9px monospace';
            radarCtx.fillText(`${contact.name.slice(0, 8)} (${contact.distance_nm.toFixed(1)}nm)`, bx + 6, by - 4);
          }
        });
      }

      radarAnimId = requestAnimationFrame(drawRadar);
    }

    drawRadar();
  }

  function getMap() {
    return map;
  }

  return {
    init,
    updateShipMarker,
    plotRoutes,
    addCustomWaypoint,
    clearCustomWaypoints,
    setRouteEndpoint,
    renderIcebergs,
    getRoutes: () => currentRoutes,
    getMap
  };
})();

if (typeof window !== 'undefined') {
  window.POLAR_MAP = POLAR_MAP;
}
