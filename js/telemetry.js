/**
 * POLARIS-AI - Real-Time Telemetry & Voyage Simulation Controller
 * Feeds live bridge sensor data, advances ship along waypoint routes,
 * and feeds streaming inputs to the Machine Learning Engine.
 */

class PolarTelemetryEngine {
  constructor() {
    this.isRunning = false;
    this.simSpeedMultiplier = 1; // 1x, 5x, 20x
    this.timerId = null;

    // Active Vessel profile
    this.selectedVesselKey = 'pc4_research_vessel';
    this.vessel = POLAR_DATA.vesselProfiles[this.selectedVesselKey];

    // Real-Time Sensor Telemetry State
    this.state = {
      lat: -55.8,
      lng: -67.2,
      heading: 165,
      speed_knots: 13.5,
      ice_concentration_pct: 12,
      ice_thickness_m: 0.35,
      compressive_scale: 0,
      swell_height_m: 2.8,
      wind_knots: 24,
      ambient_temp_c: -4.5,
      nearest_iceberg_dist_nm: 45,
      nearest_iceberg_name: 'None',
      collision_alert: false,
      autoLogToDataset: false
    };

    // Route tracking
    this.activeWaypoints = [];
    this.currentWaypointIndex = 0;
    this.voyageProgressPct = 0;
    this.totalDistanceTraveledNm = 0;
    this.totalFuelConsumedTons = 0;
    this.totalCo2EmittedTons = 0;

    // Listeners
    this.subscribers = [];
  }

  setVessel(vesselKey) {
    if (POLAR_DATA.vesselProfiles[vesselKey]) {
      this.selectedVesselKey = vesselKey;
      this.vessel = POLAR_DATA.vesselProfiles[vesselKey];
      this.notify();
    }
  }

  setRoute(waypoints) {
    this.activeWaypoints = [...waypoints];
    this.currentWaypointIndex = 0;
    this.voyageProgressPct = 0;
    this.totalDistanceTraveledNm = 0;
    this.totalFuelConsumedTons = 0;
    this.totalCo2EmittedTons = 0;

    if (this.activeWaypoints.length > 0) {
      this.state.lat = this.activeWaypoints[0][0];
      this.state.lng = this.activeWaypoints[0][1];
      this.notify();
    }
  }

  subscribe(callback) {
    this.subscribers.push(callback);
  }

  notify() {
    // Physical state calculation
    const phys = POLAR_PHYSICS.calculateVesselState(this.vessel, this.state);
    const payload = {
      state: { ...this.state },
      physics: phys,
      vessel: this.vessel,
      progressPct: this.voyageProgressPct,
      totalDistNm: +this.totalDistanceTraveledNm.toFixed(1),
      totalFuelTons: +this.totalFuelConsumedTons.toFixed(2),
      totalCo2Tons: +this.totalCo2EmittedTons.toFixed(2)
    };

    this.subscribers.forEach(cb => cb(payload));
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    const intervalMs = 1000;

    this.timerId = setInterval(() => {
      this.tick();
    }, intervalMs);
  }

  stop() {
    this.isRunning = false;
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  setSimSpeed(mult) {
    this.simSpeedMultiplier = mult;
  }

  /**
   * Main simulation tick
   */
  tick() {
    // Step forward along waypoint line
    if (this.activeWaypoints.length > 1 && this.currentWaypointIndex < this.activeWaypoints.length - 1) {
      const targetPt = this.activeWaypoints[this.currentWaypointIndex + 1];
      const nav = POLAR_PHYSICS.calculateNavMetrics(
        this.state.lat,
        this.state.lng,
        targetPt[0],
        targetPt[1]
      );

      this.state.heading = nav.bearing;

      // Advance distance: dt = 1 second * multiplier
      // Speed in nm/hr -> nm/sec
      const stepDistNm = (this.state.speed_knots / 3600) * this.simSpeedMultiplier * 15; // accelerated for smooth UI feel
      this.totalDistanceTraveledNm += stepDistNm;

      if (nav.distance_nm <= stepDistNm * 1.5) {
        // Reached next waypoint
        this.currentWaypointIndex++;
        this.state.lat = targetPt[0];
        this.state.lng = targetPt[1];
      } else {
        const toRad = deg => (deg * Math.PI) / 180;
        const dLat = (stepDistNm * Math.cos(toRad(nav.bearing))) / 60;
        const dLng = (stepDistNm * Math.sin(toRad(nav.bearing))) / (60 * Math.cos(toRad(this.state.lat)));
        this.state.lat += dLat;
        this.state.lng += dLng;
      }

      this.voyageProgressPct = Math.min(100, Math.round((this.currentWaypointIndex / (this.activeWaypoints.length - 1)) * 100));
    }

    // Realistic sensor drift/noise
    this.state.wind_knots = +(Math.max(5, this.state.wind_knots + (Math.random() - 0.5) * 1.2)).toFixed(1);
    this.state.swell_height_m = +(Math.max(0.5, this.state.swell_height_m + (Math.random() - 0.5) * 0.15)).toFixed(2);

    // Geographic ice distribution heuristic:
    // As latitude goes further south (-60° -> -75°), ice concentration & thickness increase naturally
    const southFactor = Math.max(0, (-this.state.lat - 58) / 18);
    const baseIceConc = Math.min(95, southFactor * 75 + (Math.random() - 0.5) * 4);
    const baseIceThick = Math.min(2.8, southFactor * 1.8 + (Math.random() - 0.5) * 0.05);

    // Check proximity to all icebergs
    let nearestDist = 999;
    let nearestBerg = null;
    const radarContacts = [];

    POLAR_DATA.icebergs.forEach(berg => {
      const cpa = POLAR_PHYSICS.calculateCPA(
        { lat: this.state.lat, lng: this.state.lng },
        this.state.heading,
        this.state.speed_knots,
        { lat: berg.lat, lng: berg.lng },
        berg.drift_heading_deg,
        berg.drift_speed_knots
      );

      if (cpa.distance_now_nm < 28) {
        radarContacts.push({
          name: berg.name,
          distance_nm: cpa.distance_now_nm,
          bearing: cpa.bearing_to_target,
          cpa_nm: cpa.cpa_nm,
          tcpa_min: cpa.tcpa_hours,
          danger: berg.danger_level
        });
      }

      if (cpa.distance_now_nm < nearestDist) {
        nearestDist = cpa.distance_now_nm;
        nearestBerg = berg;
      }
    });

    if (window.POLAR_APP) {
      window.POLAR_APP.radarContacts = radarContacts;
    }

    this.state.nearest_iceberg_dist_nm = +nearestDist.toFixed(1);
    this.state.nearest_iceberg_name = nearestBerg ? nearestBerg.name.split(' (')[0] : 'None Detected';

    // If near iceberg, ice concentration and collision alert rise
    if (nearestBerg && nearestDist < nearestBerg.hazard_radius_nm) {
      this.state.collision_alert = true;
      if (POLAR_AUDIO) POLAR_AUDIO.playAlert();
    } else {
      this.state.collision_alert = false;
    }

    // Cumulative fuel calculation
    const phys = POLAR_PHYSICS.calculateVesselState(this.vessel, this.state);
    const fuelStepTons = (phys.hourly_fuel_tons / 3600) * this.simSpeedMultiplier * 15;
    this.totalFuelConsumedTons += fuelStepTons;
    this.totalCo2EmittedTons += fuelStepTons * 3.206;

    // Continuous Telemetry Logging for Machine Learning model retraining
    if (this.state.autoLogToDataset && window.POLAR_APP && window.POLAR_APP.mlEngine) {
      window.POLAR_APP.logCurrentTelemetry(false); // log silently
    }

    // Notify UI
    this.notify();
  }

  /**
   * Manual override of any telemetry sensor from UI slider
   */
  updateSensor(key, value) {
    if (key in this.state) {
      this.state[key] = Number(value);
      this.notify();
    }
  }
}

if (typeof window !== 'undefined') {
  window.PolarTelemetryEngine = PolarTelemetryEngine;
}
