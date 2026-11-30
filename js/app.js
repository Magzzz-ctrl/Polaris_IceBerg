/**
 * POLARIS-AI - Main Application Controller & UI Orchestrator
 * Integrates Map, Physics, Telemetry, ML Studio, and Fuel Analytics.
 */

window.POLAR_APP = (() => {
  // Instances
  let mlEngine = null;
  let telemetry = null;
  let isWaypointEditMode = false;
  let radarContacts = [];
  let currentActiveTab = 'bridge';
  let activeRouteId = 'drake_to_palmer';
  let lossChartCanvas = null;
  let lossChartCtx = null;

  // Initialize App on DOM Ready
  function init() {
    console.log('Initializing POLARIS-AI System...');

    // 1. Initialize ML Engine with Pre-loaded Expedition Dataset
    mlEngine = new PolarMLEngine();
    mlEngine.setDataset(POLAR_DATA.initialDataset);

    // 2. Initialize Telemetry Simulator
    telemetry = new PolarTelemetryEngine();

    // 3. Initialize Polar Map & Radar HUD
    POLAR_MAP.init('polar-map', 'radar-canvas');

    // 4. Setup Chart Canvas
    lossChartCanvas = document.getElementById('loss-chart-canvas');
    if (lossChartCanvas) {
      lossChartCtx = lossChartCanvas.getContext('2d');
    }

    // 5. Populate UI Selectors & Data Tables
    populateVesselSelectors();
    populateRouteSelectors();
    renderDatasetTable();
    renderFeatureImportance(mlEngine.getFeatureImportance());

    // 6. Connect Telemetry Events
    telemetry.subscribe(onTelemetryUpdate);

    // 7. Bind Route and Map
    selectRoute(activeRouteId);

    // 8. Start Telemetry Simulation
    telemetry.start();

    // 9. Initial Prediction
    updateAIPrediction();

    // 10. Initial Loss Chart Frame
    drawEmptyLossChart();

    console.log('POLARIS-AI initialized successfully.');
  }

  /**
   * Switch Active UI Tab
   */
  function switchTab(tabId) {
    currentActiveTab = tabId;
    document.querySelectorAll('.nav-tab').forEach(tab => {
      tab.classList.toggle('active', tab.dataset.tab === tabId);
    });
    document.querySelectorAll('.tab-content').forEach(content => {
      content.classList.toggle('active', content.id === `${tabId}-tab`);
    });

    if (tabId === 'bridge') {
      setTimeout(() => {
        const map = POLAR_MAP.getMap();
        if (map) map.invalidateSize();
      }, 100);
    }

    if (POLAR_AUDIO) POLAR_AUDIO.playClick();
  }

  /**
   * Handle real-time telemetry stream tick
   */
  function onTelemetryUpdate(data) {
    const { state, physics, vessel, progressPct, totalDistNm, totalFuelTons, totalCo2Tons } = data;

    // 1. Update Header Badges
    const hazardBadge = document.getElementById('bridge-hazard-badge');
    if (hazardBadge) {
      if (state.collision_alert) {
        hazardBadge.className = 'status-badge hazard';
        hazardBadge.innerHTML = '<div class="pulse-dot"></div><span>ICE COLLISION RISK - PROXIMITY ALERT</span>';
      } else {
        hazardBadge.className = 'status-badge';
        hazardBadge.innerHTML = '<div class="pulse-dot"></div><span>TACTICAL BRIDGE ONLINE</span>';
      }
    }

    // 2. Update Map Markers
    POLAR_MAP.updateShipMarker(state.lat, state.lng, state.heading, state.speed_knots);

    // 3. Update HUD Elements
    setText('hud-lat', `${Math.abs(state.lat).toFixed(2)}°S`);
    setText('hud-lng', `${Math.abs(state.lng).toFixed(2)}°${state.lng < 0 ? 'W' : 'E'}`);
    setText('hud-speed', `${state.speed_knots} kts`);
    setText('hud-heading', `${Math.round(state.heading)}°`);
    setText('hud-ice-conc', `${Math.round(state.ice_concentration_pct)}%`);
    setText('hud-ice-thick', `${state.ice_thickness_m.toFixed(2)} m`);
    setText('hud-fuel-rate', `${physics.hourly_fuel_tons.toFixed(2)} t/h`);
    setText('hud-daily-fuel', `${physics.daily_fuel_tons.toFixed(1)} t/day`);
    setText('hud-resistance', `${physics.total_resistance_kn.toFixed(0)} kN`);
    setText('hud-engine-load', `${physics.engine_load_pct}%`);
    setText('hud-hazard-idx', `${physics.hazard_index}%`);
    setText('hud-nearest-berg', `${state.nearest_iceberg_name} (${state.nearest_iceberg_dist_nm} NM)`);

    // Progress
    setText('hud-progress-pct', `${progressPct}%`);
    const progBar = document.getElementById('voyage-progress-bar');
    if (progBar) progBar.style.width = `${progressPct}%`;
    setText('hud-voyage-dist', `${totalDistNm} NM`);
    setText('hud-cum-fuel', `${totalFuelTons} MT`);

    // 4. Update Fuel & IMO CII Tab
    updateFuelTab(physics, vessel, state, totalFuelTons, totalCo2Tons);

    // 5. Update Telemetry Sliders (if not actively being dragged)
    updateTelemetryForm(state);
    updateVesselSpecsDisplay(vessel);

    // 6. Update Model Inference Card in ML Studio
    updateAIPrediction();
  }

  /**
   * Update Fuel Dashboard and IMO CII Rating
   */
  function updateFuelTab(phys, vessel, state, cumFuel, cumCo2) {
    const ciiBadge = document.getElementById('cii-badge');
    const ciiDesc = document.getElementById('cii-desc');
    const ciiEeoi = document.getElementById('cii-eeoi-val');
    if (ciiBadge) {
      ciiBadge.innerText = phys.cii_grade;
      ciiBadge.style.color = phys.cii_color;
      ciiBadge.style.borderColor = phys.cii_color;
    }
    if (ciiDesc) ciiDesc.innerText = phys.cii_description;
    if (ciiEeoi) ciiEeoi.innerText = `${phys.eeoi} g CO2/t-nm`;

    // Eco-steaming calculation
    const ecoRec = POLAR_PHYSICS.findEcoSpeed(vessel, state);
    setText('eco-speed-rec', `${ecoRec.eco_speed_knots} Knots`);
    setText('eco-fuel-savings-rate', `${((1 - (ecoRec.min_fuel_per_nm / phys.fuel_per_nm)) * 100).toFixed(0)}%`);

    // Route Comparison calculation (AI Eco-route vs Direct route)
    const activeTemplate = POLAR_DATA.routeTemplates.find(r => r.id === activeRouteId);
    if (activeTemplate) {
      const distDirect = activeTemplate.total_dist_direct_nm;
      const distEco = +(distDirect * 1.08).toFixed(0); // slightly longer nautical track

      // In direct route, ship travels through dense pack ice (high resistance)
      const directAvgIceConc = 65;
      const directAvgIceThick = 1.6;
      const directSimState = Object.assign({}, state, {
        ice_concentration_pct: directAvgIceConc,
        ice_thickness_m: directAvgIceThick
      });
      const directPhys = POLAR_PHYSICS.calculateVesselState(vessel, directSimState);

      // In Eco route, ship follows open polynyas/leads (much lower resistance)
      const ecoAvgIceConc = 18;
      const ecoAvgIceThick = 0.4;
      const ecoSimState = Object.assign({}, state, {
        ice_concentration_pct: ecoAvgIceConc,
        ice_thickness_m: ecoAvgIceThick
      });
      const ecoPhys = POLAR_PHYSICS.calculateVesselState(vessel, ecoSimState);

      const directTotalFuel = +((distDirect / state.speed_knots) * directPhys.hourly_fuel_tons).toFixed(1);
      const ecoTotalFuel = +((distEco / state.speed_knots) * ecoPhys.hourly_fuel_tons).toFixed(1);
      const fuelSaved = +(directTotalFuel - ecoTotalFuel).toFixed(1);
      const costSaved = Math.round(fuelSaved * 850); // $850 per tonne MGO in polar bunkering
      const co2Saved = +(fuelSaved * 3.206).toFixed(1);

      setText('cmp-direct-dist', `${distDirect} NM`);
      setText('cmp-eco-dist', `${distEco} NM`);
      setText('cmp-direct-fuel', `${directTotalFuel} MT`);
      setText('cmp-eco-fuel', `${ecoTotalFuel} MT`);
      setText('cmp-fuel-saved', `${fuelSaved > 0 ? fuelSaved : 0} MT`);
      setText('cmp-cost-saved', `$${costSaved.toLocaleString()}`);
      setText('cmp-co2-saved', `${co2Saved > 0 ? co2Saved : 0} MT`);
      setText('cmp-direct-cii', directPhys.cii_grade);
      setText('cmp-eco-cii', ecoPhys.cii_grade);
    }
  }

  /**
   * Train ML Model with In-Browser Studio
   */
  async function trainModel() {
    if (mlEngine.isTraining) {
      mlEngine.stopTraining();
      return;
    }

    const trainBtn = document.getElementById('btn-train-model');
    const epochs = parseInt(document.getElementById('param-epochs').value) || 40;
    const lr = parseFloat(document.getElementById('param-lr').value) || 0.008;
    const batchSize = parseInt(document.getElementById('param-batch-size').value) || 32;
    const hidden1 = parseInt(document.getElementById('param-hidden1').value) || 24;
    const hidden2 = parseInt(document.getElementById('param-hidden2').value) || 12;

    if (trainBtn) {
      trainBtn.innerHTML = '<span>⏹</span> Stop Training';
      trainBtn.classList.remove('btn-polar');
      trainBtn.classList.add('btn-secondary');
    }

    // Callbacks for live chart update
    mlEngine.onEpochCallback = epochData => {
      setText('train-epoch-curr', epochData.epoch);
      setText('train-epoch-total', epochData.totalEpochs);
      setText('train-mse-loss', epochData.trainMse);
      setText('train-val-loss', epochData.valMse);
      setText('train-r2-score', epochData.r2);

      const progBar = document.getElementById('train-progress-fill');
      if (progBar) progBar.style.width = `${epochData.progressPct}%`;

      drawLossChart(mlEngine.trainingHistory);
    };

    mlEngine.onCompleteCallback = metrics => {
      if (trainBtn) {
        trainBtn.innerHTML = '<span>⚡</span> Start Neural Model Training';
        trainBtn.classList.remove('btn-secondary');
        trainBtn.classList.add('btn-polar');
      }

      if (metrics) {
        setText('eval-mae-fuel', `${metrics.maeFuel} MT/day`);
        setText('eval-mae-haz', `${metrics.maeHaz}%`);
        setText('eval-rmse', `${metrics.rmseFuel}`);
        setText('eval-r2-final', `${metrics.r2Score}`);
      }

      renderFeatureImportance(mlEngine.getFeatureImportance());
      updateAIPrediction();

      if (POLAR_AUDIO) POLAR_AUDIO.playSonarPing();
    };

    try {
      await mlEngine.train({ epochs, lr, batchSize, hidden1, hidden2 });
    } catch (err) {
      console.error('Training failed:', err);
      alert('Training error: ' + err.message);
      if (trainBtn) {
        trainBtn.innerHTML = '<span>⚡</span> Start Neural Model Training';
        trainBtn.classList.remove('btn-secondary');
        trainBtn.classList.add('btn-polar');
      }
    }
  }

  /**
   * Real-time inference using trained model
   */
  function updateAIPrediction() {
    if (!mlEngine) return;
    const currentSensors = telemetry.state;
    const pred = mlEngine.predict({
      speed_knots: currentSensors.speed_knots,
      ice_concentration_pct: currentSensors.ice_concentration_pct,
      ice_thickness_m: currentSensors.ice_thickness_m,
      compressive_ice_scale: currentSensors.compressive_scale,
      swell_height_m: currentSensors.swell_height_m,
      wind_knots: currentSensors.wind_knots,
      hull_friction_coeff: telemetry.vessel.hull_friction_coeff,
      displacement_dwt: telemetry.vessel.displacement_dwt
    });

    setText('pred-fuel-val', `${pred.fuel_consumption_t_day} MT/day`);
    setText('pred-hazard-val', `${pred.collision_hazard_index}%`);
    setText('pred-confidence', `${pred.confidence_pct}%`);
    const statusBadge = document.getElementById('pred-model-status');
    if (statusBadge) {
      statusBadge.innerText = pred.isAIPrediction ? 'AI Neural Net Model (Trained)' : 'Physics Baseline Fallback';
      statusBadge.style.color = pred.isAIPrediction ? '#00f0ff' : '#94a3b8';
    }
  }

  /**
   * Log current real-time telemetry observation into the dataset
   */
  function logCurrentTelemetry(showToast = true) {
    const s = telemetry.state;
    const phys = POLAR_PHYSICS.calculateVesselState(telemetry.vessel, s);

    const newRow = {
      id: `OBS-${Date.now().toString().slice(-4)}`,
      vessel_class: telemetry.selectedVesselKey,
      polar_class: telemetry.vessel.polar_class,
      speed_knots: s.speed_knots,
      ice_concentration_pct: s.ice_concentration_pct,
      ice_thickness_m: s.ice_thickness_m,
      compressive_ice_scale: s.compressive_scale,
      swell_height_m: s.swell_height_m,
      wind_knots: s.wind_knots,
      ambient_temp_c: s.ambient_temp_c,
      hull_friction_coeff: telemetry.vessel.hull_friction_coeff,
      displacement_dwt: telemetry.vessel.displacement_dwt,
      engine_load_pct: phys.engine_load_pct,
      resistance_kn: phys.total_resistance_kn,
      fuel_consumption_t_day: phys.daily_fuel_tons,
      collision_hazard_index: phys.hazard_index,
      eeoi_g_co2_ton_nm: phys.eeoi
    };

    mlEngine.addObservation(newRow);
    renderDatasetTable();
    setText('dataset-row-count', `${mlEngine.dataset.length} samples`);

    if (showToast) {
      if (POLAR_AUDIO) POLAR_AUDIO.playClick();
      alert(`Logged Telemetry Sample ${newRow.id} to Dataset. Total records: ${mlEngine.dataset.length}`);
    }
  }

  /**
   * Render training history loss curve on HTML5 Canvas
   */
  function drawLossChart(history) {
    if (!lossChartCanvas || !lossChartCtx) return;
    const ctx = lossChartCtx;
    const w = lossChartCanvas.width;
    const h = lossChartCanvas.height;
    const pad = 35;

    ctx.clearRect(0, 0, w, h);

    // Background grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;
    for (let y = pad; y < h - pad; y += 30) {
      ctx.beginPath();
      ctx.moveTo(pad, y);
      ctx.lineTo(w - pad, y);
      ctx.stroke();
    }
    for (let x = pad; x < w - pad; x += 50) {
      ctx.beginPath();
      ctx.moveTo(x, pad);
      ctx.lineTo(x, h - pad);
      ctx.stroke();
    }

    if (!history.trainLoss || history.trainLoss.length < 2) {
      drawEmptyLossChart();
      return;
    }

    const n = history.trainLoss.length;
    const maxVal = Math.max(...history.trainLoss, ...history.valLoss, 0.1) * 1.1;
    const minVal = 0;

    const getX = idx => pad + (idx / (n - 1)) * (w - 2 * pad);
    const getY = val => h - pad - ((val - minVal) / (maxVal - minVal)) * (h - 2 * pad);

    // Train Loss Line (Cyan)
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    history.trainLoss.forEach((loss, i) => {
      const x = getX(i);
      const y = getY(loss);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Validation Loss Line (Emerald)
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    history.valLoss.forEach((loss, i) => {
      const x = getX(i);
      const y = getY(loss);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.setLineDash([]);

    // Axes Labels
    ctx.fillStyle = '#64748b';
    ctx.font = '10px monospace';
    ctx.fillText('Loss (MSE)', 4, 18);
    ctx.fillText(`Epochs: ${n}`, w - 70, h - 8);
  }

  function drawEmptyLossChart() {
    if (!lossChartCanvas || !lossChartCtx) return;
    const ctx = lossChartCtx;
    const w = lossChartCanvas.width;
    const h = lossChartCanvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#64748b';
    ctx.font = '12px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Awaiting Model Training Start...', w / 2, h / 2);
    ctx.textAlign = 'left';
  }

  /**
   * Render Feature Sensitivity / Importance Bars
   */
  function renderFeatureImportance(features) {
    const container = document.getElementById('feature-bars-container');
    if (!container) return;
    container.innerHTML = '';

    features.forEach(f => {
      const row = document.createElement('div');
      row.className = 'feature-bar-row';
      row.innerHTML = `
        <span class="text-slate-300">${f.feature}</span>
        <div class="bar-track">
          <div class="bar-fill" style="width: ${f.importance}%"></div>
        </div>
        <span class="font-mono text-cyan-core text-right">${f.importance}%</span>
      `;
      container.appendChild(row);
    });
  }

  /**
   * Render dataset samples into HTML table
   */
  function renderDatasetTable() {
    const tbody = document.getElementById('dataset-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    // Show last 30 samples
    const displaySamples = mlEngine.dataset.slice(-30).reverse();
    displaySamples.forEach(row => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="text-cyan-core font-semibold">${row.id}</td>
        <td>${row.polar_class}</td>
        <td>${row.speed_knots} kt</td>
        <td>${row.ice_concentration_pct}%</td>
        <td>${row.ice_thickness_m} m</td>
        <td>${row.wind_knots} kt</td>
        <td>${row.swell_height_m} m</td>
        <td class="font-bold text-white">${row.fuel_consumption_t_day} t</td>
        <td class="${row.collision_hazard_index > 50 ? 'text-rose-400' : 'text-emerald-400'}">${row.collision_hazard_index}%</td>
      `;
      tbody.appendChild(tr);
    });

    setText('dataset-row-count', `${mlEngine.dataset.length} expedition records`);
  }

  /**
   * Route selection and map update
   */
  function selectRoute(routeId) {
    activeRouteId = routeId;
    const template = POLAR_DATA.routeTemplates.find(r => r.id === routeId);
    if (!template) return;

    const origin = POLAR_DATA.stations.find(s => s.id === template.origin);
    const dest = POLAR_DATA.stations.find(s => s.id === template.destination);
    if (!origin || !dest) return;

    const routes = POLAR_MAP.plotRoutes(
      { lat: origin.lat, lng: origin.lng },
      { lat: dest.lat, lng: dest.lng }
    );

    // Set telemetry active waypoints to Eco route by default
    telemetry.setRoute(routes.eco);

    // Update labels
    setText('active-route-name', template.name);
    setText('active-route-desc', template.description);
  }

  function setDestination(stationId) {
    const origin = POLAR_DATA.stations.find(s => s.id === 'ushuaia');
    const dest = POLAR_DATA.stations.find(s => s.id === stationId);
    if (!origin || !dest) return;

    const routes = POLAR_MAP.plotRoutes(
      { lat: origin.lat, lng: origin.lng },
      { lat: dest.lat, lng: dest.lng }
    );
    telemetry.setRoute(routes.eco);
    switchTab('bridge');
    alert(`Destination set to ${dest.name}. Route plotted from Ushuaia.`);
  }

  /**
   * Populate UI Selectors
   */
  function populateVesselSelectors() {
    const select = document.getElementById('vessel-select');
    if (!select) return;
    select.innerHTML = '';
    Object.keys(POLAR_DATA.vesselProfiles).forEach(key => {
      const v = POLAR_DATA.vesselProfiles[key];
      const opt = document.createElement('option');
      opt.value = key;
      opt.text = `${v.polar_class} - ${v.name}`;
      if (key === telemetry.selectedVesselKey) opt.selected = true;
      select.appendChild(opt);
    });

    select.addEventListener('change', e => {
      telemetry.setVessel(e.target.value);
    });
  }

  function populateRouteSelectors() {
    const select = document.getElementById('route-select');
    if (!select) return;
    select.innerHTML = '';
    POLAR_DATA.routeTemplates.forEach(r => {
      const opt = document.createElement('option');
      opt.value = r.id;
      opt.text = r.name;
      if (r.id === activeRouteId) opt.selected = true;
      select.appendChild(opt);
    });

    select.addEventListener('change', e => {
      selectRoute(e.target.value);
    });
  }

  /**
   * Sync sensor form sliders
   */
  function updateTelemetryForm(state) {
    setSliderVal('slider-speed', 'val-speed', state.speed_knots, 'kts');
    setSliderVal('slider-ice-conc', 'val-ice-conc', Math.round(state.ice_concentration_pct), '%');
    setSliderVal('slider-ice-thick', 'val-ice-thick', state.ice_thickness_m.toFixed(2), 'm');
    setSliderVal('slider-compressive', 'val-compressive', state.compressive_scale, 'scale');
    setSliderVal('slider-swell', 'val-swell', state.swell_height_m.toFixed(1), 'm');
    setSliderVal('slider-wind', 'val-wind', Math.round(state.wind_knots), 'kts');
    setSliderVal('slider-temp', 'val-temp', state.ambient_temp_c.toFixed(1), '°C');
  }

  function setSliderVal(sliderId, labelId, val, unit) {
    const label = document.getElementById(labelId);
    if (label) label.innerText = `${val} ${unit}`;
    const slider = document.getElementById(sliderId);
    if (slider && document.activeElement !== slider) {
      slider.value = val;
    }
  }

  /**
   * Update vessel specifications display
   */
  function updateVesselSpecsDisplay(vessel) {
    if (!vessel) return;
    setText('spec-dwt', `${vessel.displacement_dwt.toLocaleString()} DWT`);
    setText('spec-power', `${vessel.installed_power_mw.toFixed(1)} MW`);
    setText('spec-ice-max', `${vessel.max_ice_thickness_m.toFixed(1)} m`);
    setText('spec-friction', `${vessel.hull_friction_coeff.toFixed(3)}`);
  }

  /**
   * Switch between Eco, Direct, and Safety routes
   */
  function setRouteMode(mode) {
    document.querySelectorAll('.route-btn').forEach(b => {
      b.className = 'route-btn';
    });
    const btn = document.getElementById(`btn-route-${mode}`);
    if (btn) btn.className = `route-btn active-${mode}`;

    const routes = POLAR_MAP.getRoutes();
    if (routes && routes[mode] && telemetry) {
      telemetry.setRoute(routes[mode]);
    }
  }

  /**
   * Helper to set text content safely
   */
  function setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.innerText = text;
  }

  /**
   * Export Dataset to CSV
   */
  function exportDatasetCSV() {
    const data = mlEngine.dataset;
    if (!data.length) return;

    const headers = Object.keys(data[0]);
    let csvContent = 'data:text/csv;charset=utf-8,' + headers.join(',') + '\n';

    data.forEach(row => {
      const rowArr = headers.map(h => row[h]);
      csvContent += rowArr.join(',') + '\n';
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `antarc_iceberg_fuel_dataset_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return {
    init,
    switchTab,
    selectRoute,
    setRouteMode,
    setDestination,
    trainModel,
    logCurrentTelemetry,
    exportDatasetCSV,
    isWaypointEditMode,
    get mlEngine() { return mlEngine; },
    get telemetry() { return telemetry; },
    radarContacts
  };
})();

// Initialize on DOM load
window.addEventListener('DOMContentLoaded', () => {
  window.POLAR_APP.init();
});
