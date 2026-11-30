/**
 * POLARIS-AI - Polar Hydrodynamic & Ice Resistance Physics Engine
 * Implements Lindqvist (1989) Ice Resistance Model, Holtrop-Mennen Open Water,
 * and IMO Polar Code / CII Carbon Intensity Indicator calculations.
 */

const POLAR_PHYSICS = (() => {
  // Physical constants
  const RHO_SEAWATER = 1026; // kg/m^3
  const RHO_SEA_ICE = 900;    // kg/m^3
  const G = 9.80665;          // m/s^2
  const KNOT_TO_MS = 0.514444;
  const CO2_FACTOR_MGO = 3.206; // tonnes CO2 per tonne MGO fuel

  /**
   * Calculates instantaneous resistance, power, and fuel consumption
   * @param {Object} vessel - Vessel profile from POLAR_DATA
   * @param {Object} env - Environmental inputs
   *   speed_knots, ice_concentration_pct, ice_thickness_m, compressive_scale,
   *   swell_height_m, wind_knots, temp_c
   */
  function calculateVesselState(vessel, env) {
    const speed = Math.max(0.1, Number(env.speed_knots) || 10);
    const v_ms = speed * KNOT_TO_MS;
    const ice_conc = Math.max(0, Math.min(100, Number(env.ice_concentration_pct) || 0));
    const ice_thick = Math.max(0, Number(env.ice_thickness_m) || 0);
    const compressive = Math.max(0, Math.min(3, Number(env.compressive_scale) || 0));
    const swell = Math.max(0, Number(env.swell_height_m) || 1.5);
    const wind = Math.max(0, Number(env.wind_knots) || 15);
    const dwt = vessel.displacement_dwt;
    const installed_kw = vessel.installed_power_mw * 1000;
    const friction = vessel.hull_friction_coeff || 0.10;

    // 1. Open Water Hydrodynamic Resistance (Holtrop-Mennen empirical approximation)
    // R_ow = 0.5 * rho * V^2 * S * Ct
    // Wetted surface S ≈ c * sqrt(DWT * L)
    const length_bp = Math.pow(dwt, 0.333) * 6.5;
    const beam = length_bp / 6.2;
    const draft = beam / 2.6;
    const wetted_surface = 1.05 * Math.pow(dwt, 0.666) * 7.5;
    
    // Froude number Fn = V / sqrt(g * L)
    const fn = v_ms / Math.sqrt(G * length_bp);
    const ct = (0.0016 + 0.0012 * Math.pow(fn, 2.5)) * (1 + 0.05 * Math.max(0, fn - 0.2) * 10);
    const r_ow_kn = (0.5 * RHO_SEAWATER * Math.pow(v_ms, 2) * wetted_surface * ct) / 1000;

    // 2. Weather Added Resistance (Wind & Swell / Waves)
    // Wind resistance: 0.5 * rho_air * V_rel^2 * Frontal_Area * Cx
    const frontal_area = beam * 14;
    const wind_ms = wind * KNOT_TO_MS;
    const r_wind_kn = (0.5 * 1.25 * Math.pow(v_ms + wind_ms * 0.7, 2) * frontal_area * 0.8) / 1000;
    
    // Added resistance in regular/irregular waves (Swell)
    const r_swell_kn = (0.018 * Math.pow(swell, 1.85) * Math.pow(beam, 1.1) * Math.sqrt(length_bp)) * (speed / 10);

    // 3. Ice Resistance - Lindqvist Model
    // R_ice = (R_crush + R_breaking + R_submersion) * (1 + compressive_factor)
    let r_ice_kn = 0;
    let r_crush_kn = 0;
    let r_breaking_kn = 0;
    let r_submersion_kn = 0;

    if (ice_conc > 2 && ice_thick > 0.02) {
      const conc_ratio = ice_conc / 100;
      const h = ice_thick;
      const phi_stem_rad = 25 * (Math.PI / 180); // Bow stem angle ~25 deg for polar bows
      const alpha_waterline_rad = 32 * (Math.PI / 180); // Waterline angle
      const flexural_strength_kpa = 520; // Polar ice flexural strength (typical 500-600 kPa)
      const crushing_strength_kpa = 2200; // Polar ice compressive crushing strength

      // Lindqvist crushing resistance
      const r_crush_n = 0.5 * crushing_strength_kpa * 1000 * Math.pow(h, 2) * 
                        (Math.tan(phi_stem_rad) + (friction * Math.cos(phi_stem_rad)) / Math.sin(alpha_waterline_rad)) * 
                        (1 / (1 + (friction / Math.tan(phi_stem_rad))));
      r_crush_kn = (r_crush_n / 1000) * conc_ratio * 0.45;

      // Lindqvist breaking resistance
      const r_breaking_n = 0.001 * flexural_strength_kpa * 1000 * Math.pow(h, 1.6) * 
                           beam * (1 + 0.04 * v_ms) * (1 + 1.2 * friction);
      r_breaking_kn = (r_breaking_n / 1000) * conc_ratio * 0.6;

      // Lindqvist submersion resistance (buoyancy & friction of cleared broken ice floes)
      const delta_rho = RHO_SEAWATER - RHO_SEA_ICE;
      const r_sub_n = delta_rho * G * h * beam * draft * 
                      (1 + 0.3 * (v_ms / Math.sqrt(G * h))) * 
                      (1 + 2.5 * friction * (length_bp / draft));
      r_submersion_kn = (r_sub_n / 1000) * conc_ratio * 0.75;

      // Compressive ice penalty
      const comp_mult = 1 + compressive * 0.45;

      r_ice_kn = (r_crush_kn + r_breaking_kn + r_submersion_kn) * comp_mult;
    }

    // Total Hydrodynamic + Polar Resistance
    const open_water_factor = Math.max(0.1, 1 - (ice_conc / 100) * 0.85);
    const total_resistance_kn = (r_ow_kn + r_wind_kn + r_swell_kn) * open_water_factor + r_ice_kn;

    // 4. Propulsion & Required Shaft Power
    // Propulsive efficiency in ice drops due to ice-propeller interaction / ventilation
    const eta_prop = Math.max(0.42, 0.68 - (ice_conc / 100) * 0.22);
    const req_propulsion_power_kw = (total_resistance_kn * v_ms) / eta_prop;
    const total_power_kw = req_propulsion_power_kw;

    // Engine Load % (relative to vessel installed power)
    const engine_load = Math.min(1.15, total_power_kw / installed_kw);
    const engine_load_pct = +(engine_load * 100).toFixed(1);

    // Is the vessel overpowered / bogged down in ice?
    const is_beset_in_ice = engine_load > 1.05 && speed < 3.0 && ice_thick > vessel.max_ice_thickness_m;

    // 5. Specific Fuel Oil Consumption & Burn Rate
    // SFOC curve penalty when operating off optimal ~80-85% MCR
    const load_divergence = Math.abs(engine_load - 0.82);
    const sfoc_penalty = 1 + Math.pow(load_divergence, 1.8) * 0.35;
    const dynamic_sfoc = vessel.base_sfoc_g_kwh * sfoc_penalty;

    // Propulsion fuel (Tonnes / hr & Tonnes / day)
    const hourly_prop_tons = (Math.min(total_power_kw, installed_kw * 1.05) * dynamic_sfoc) / 1000000;
    const hourly_hotel_tons = vessel.daily_hotel_load_tons / 24;
    const hourly_fuel_tons = +(hourly_prop_tons + hourly_hotel_tons).toFixed(3);
    const daily_fuel_tons = +(hourly_fuel_tons * 24).toFixed(2);

    // Fuel per Nautical Mile (MT / NM)
    const fuel_per_nm = +(hourly_fuel_tons / speed).toFixed(4);

    // Daily and Hourly CO2 emissions
    const hourly_co2_tons = +(hourly_fuel_tons * CO2_FACTOR_MGO).toFixed(3);
    const daily_co2_tons = +(daily_fuel_tons * CO2_FACTOR_MGO).toFixed(2);

    // 6. EEOI (Energy Efficiency Operational Indicator: grams CO2 per tonne-nautical mile)
    const cargo_payload = dwt * 0.65;
    const eeoi = +((hourly_co2_tons * 1000000) / (cargo_payload * speed)).toFixed(2);

    // 7. IMO Carbon Intensity Indicator (CII) Rating (A through E)
    // Target polar CII reference line benchmark ~ 8.5 gCO2 / dwt.nm
    const cii_reference = 9.2 * Math.pow(dwt, -0.09);
    const cii_ratio = eeoi / cii_reference;
    let cii_grade = 'C';
    let cii_description = 'Moderate Compliance';
    let cii_color = '#eab308'; // yellow

    if (cii_ratio < 0.78) {
      cii_grade = 'A';
      cii_description = 'Major Superior';
      cii_color = '#10b981'; // green
    } else if (cii_ratio < 0.92) {
      cii_grade = 'B';
      cii_description = 'Minor Superior';
      cii_color = '#34d399'; // light green
    } else if (cii_ratio <= 1.08) {
      cii_grade = 'C';
      cii_description = 'Standard Moderate';
      cii_color = '#facc15'; // yellow
    } else if (cii_ratio <= 1.25) {
      cii_grade = 'D';
      cii_description = 'Minor Inferior (Corrective Plan Req.)';
      cii_color = '#f97316'; // orange
    } else {
      cii_grade = 'E';
      cii_description = 'Inferior (High Penalty Risk)';
      cii_color = '#ef4444'; // red
    }

    // 8. Polar Hazard & Collision Risk Assessment Index (0 - 100%)
    // Factors: Kinetic energy vs structural capability, ice thickness vs Polar Class rating,
    // sea conditions (swell induces pitching impacts on ice floes), visibility
    const structural_overlimit = Math.max(0, (ice_thick - vessel.max_ice_thickness_m) / vessel.max_ice_thickness_m) * 60;
    const speed_risk = Math.pow(speed / 14, 2) * (ice_conc > 10 ? 28 : 8);
    const compression_risk = compressive * 12;
    const weather_risk = (swell / 6) * 12 + (wind / 50) * 8;
    const raw_hazard = 4 + structural_overlimit + speed_risk + compression_risk + weather_risk;
    const hazard_index = Math.min(100, Math.max(1, Math.round(raw_hazard)));

    return {
      speed_knots: speed,
      v_ms: +v_ms.toFixed(2),
      r_ow_kn: +r_ow_kn.toFixed(1),
      r_wind_kn: +r_wind_kn.toFixed(1),
      r_swell_kn: +r_swell_kn.toFixed(1),
      r_ice_kn: +r_ice_kn.toFixed(1),
      total_resistance_kn: +total_resistance_kn.toFixed(1),
      req_power_kw: Math.round(total_power_kw),
      engine_load_pct: engine_load_pct,
      is_beset_in_ice,
      hourly_fuel_tons,
      daily_fuel_tons,
      fuel_per_nm,
      hourly_co2_tons,
      daily_co2_tons,
      eeoi,
      cii_grade,
      cii_description,
      cii_color,
      hazard_index
    };
  }

  /**
   * Find the optimal eco-steaming speed for given polar conditions
   * Balances minimum fuel burn per nautical mile vs transit time
   */
  function findEcoSpeed(vessel, env) {
    let minFuelPerNm = Infinity;
    let bestSpeed = 10;
    const minSpeed = Math.max(4, env.ice_concentration_pct > 50 ? 5 : 4);
    const maxSpeed = Math.min(vessel.service_speed_knots, env.ice_thickness_m > 1.2 ? 11 : 16);

    for (let s = minSpeed; s <= maxSpeed; s += 0.5) {
      const testEnv = Object.assign({}, env, { speed_knots: s });
      const state = calculateVesselState(vessel, testEnv);
      if (state.engine_load_pct <= 95 && state.fuel_per_nm < minFuelPerNm) {
        minFuelPerNm = state.fuel_per_nm;
        bestSpeed = s;
      }
    }

    return {
      eco_speed_knots: bestSpeed,
      min_fuel_per_nm: minFuelPerNm
    };
  }

  /**
   * Calculates distance (in nautical miles) and initial bearing between two coordinates
   * Haversine formula on spherical Earth
   */
  function calculateNavMetrics(lat1, lon1, lat2, lon2) {
    const R_NM = 3440.065; // Earth radius in nautical miles
    const toRad = deg => (deg * Math.PI) / 180;
    const toDeg = rad => (rad * 180) / Math.PI;

    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const l1 = toRad(lat1);
    const l2 = toRad(lat2);

    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(l1) * Math.cos(l2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distance_nm = +(R_NM * c).toFixed(1);

    // Initial bearing
    const y = Math.sin(dLon) * Math.cos(l2);
    const x = Math.cos(l1) * Math.sin(l2) - Math.sin(l1) * Math.cos(l2) * Math.cos(dLon);
    const bearing = +((toDeg(Math.atan2(y, x)) + 360) % 360).toFixed(1);

    return { distance_nm, bearing };
  }

  /**
   * Closest Point of Approach (CPA) and Time to CPA (TCPA) relative to an iceberg
   */
  function calculateCPA(shipPos, shipHeading, shipSpeedKnots, bergPos, bergDriftHeading, bergDriftKnots) {
    const nav = calculateNavMetrics(shipPos.lat, shipPos.lng, bergPos.lat, bergPos.lng);
    const dist_nm = nav.distance_nm;

    const toRad = deg => (deg * Math.PI) / 180;
    // Relative velocity vector (Ship - Berg)
    const v_ship_x = shipSpeedKnots * Math.sin(toRad(shipHeading));
    const v_ship_y = shipSpeedKnots * Math.cos(toRad(shipHeading));
    const v_berg_x = bergDriftKnots * Math.sin(toRad(bergDriftHeading));
    const v_berg_y = bergDriftKnots * Math.cos(toRad(bergDriftHeading));

    const rel_vx = v_ship_x - v_berg_x;
    const rel_vy = v_ship_y - v_berg_y;
    const rel_speed = Math.sqrt(rel_vx * rel_vx + rel_vy * rel_vy);

    if (rel_speed < 0.1) {
      return { cpa_nm: dist_nm, tcpa_hours: 0, distance_now_nm: dist_nm };
    }

    // Displacement vector from ship to berg
    const dx = dist_nm * Math.sin(toRad(nav.bearing));
    const dy = dist_nm * Math.cos(toRad(nav.bearing));

    // Projection of position on relative velocity
    const tcpa_hours = (dx * rel_vx + dy * rel_vy) / (rel_speed * rel_speed);
    let cpa_nm;

    if (tcpa_hours <= 0) {
      // Diverging or already at closest point
      cpa_nm = dist_nm;
    } else {
      const cpa_x = dx - rel_vx * tcpa_hours;
      const cpa_y = dy - rel_vy * tcpa_hours;
      cpa_nm = Math.sqrt(cpa_x * cpa_x + cpa_y * cpa_y);
    }

    return {
      distance_now_nm: dist_nm,
      bearing_to_target: nav.bearing,
      cpa_nm: +cpa_nm.toFixed(2),
      tcpa_hours: +(tcpa_hours * 60).toFixed(1) // in minutes
    };
  }

  return {
    calculateVesselState,
    findEcoSpeed,
    calculateNavMetrics,
    calculateCPA
  };
})();

if (typeof window !== 'undefined') {
  window.POLAR_PHYSICS = POLAR_PHYSICS;
}
