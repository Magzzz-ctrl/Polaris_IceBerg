/**
 * POLARIS-AI - Antarctic Iceberg Navigation & Ship Fuel Optimization
 * Data Repository: Stations, Icebergs, Vessel Specs, and Expedition Dataset
 */

const POLAR_DATA = (() => {
  // Antarctic Ports & Research Bases
  const stations = [
    { id: 'ushuaia', name: 'Ushuaia (Gateway Port)', lat: -54.8019, lng: -68.3030, type: 'port', country: 'Argentina' },
    { id: 'punta_arenas', name: 'Punta Arenas', lat: -53.1638, lng: -70.9171, type: 'port', country: 'Chile' },
    { id: 'palmer', name: 'Palmer Station', lat: -64.7742, lng: -64.0531, type: 'station', country: 'USA' },
    { id: 'rothera', name: 'Rothera Research Base', lat: -67.5701, lng: -68.1250, type: 'station', country: 'UK' },
    { id: 'esperanza', name: 'Esperanza Base (Hope Bay)', lat: -63.3972, lng: -56.9983, type: 'station', country: 'Argentina' },
    { id: 'mcmurdo', name: 'McMurdo Station (Ross Island)', lat: -77.8460, lng: 166.6680, type: 'station', country: 'USA' },
    { id: 'halley_vi', name: 'Halley VI Station (Brunt Shelf)', lat: -75.5833, lng: -26.7167, type: 'station', country: 'UK' },
    { id: 'davis', name: 'Davis Research Station', lat: -68.5761, lng: 77.9672, type: 'station', country: 'Australia' },
    { id: 'mawson', name: 'Mawson Station', lat: -67.6044, lng: 62.8742, type: 'station', country: 'Australia' },
    { id: 'casey', name: 'Casey Station', lat: -66.2822, lng: 110.5283, type: 'station', country: 'Australia' },
    { id: 'hobart', name: 'Hobart (Gateway Port)', lat: -42.8821, lng: 147.3272, type: 'port', country: 'Australia' }
  ];

  // Major Antarctic Icebergs (Dynamic positions & drift vectors)
  const icebergs = [
    {
      id: 'a23a',
      name: 'Mega-Iceberg A23a (World Largest)',
      lat: -59.8,
      lng: -47.2,
      length_km: 72,
      width_km: 54,
      area_sqkm: 3880,
      drift_speed_knots: 1.35,
      drift_heading_deg: 38,
      hazard_radius_nm: 35,
      type: 'tabular_mega',
      danger_level: 'CRITICAL',
      detected_by: 'Copernicus Sentinel-1 SAR',
      description: 'Calved from Filchner Ice Shelf in 1986. Currently traversing iceberg alley into South Scotia Sea.'
    },
    {
      id: 'a76a',
      name: 'Iceberg A-76A',
      lat: -55.2,
      lng: -41.5,
      length_km: 48,
      width_km: 26,
      area_sqkm: 1240,
      drift_speed_knots: 1.1,
      drift_heading_deg: 45,
      hazard_radius_nm: 22,
      type: 'tabular_large',
      danger_level: 'HIGH',
      detected_by: 'MODIS Aqua / SAR',
      description: 'Fragment of record A-76, drifting toward South Georgia Island shallow waters.'
    },
    {
      id: 'd28',
      name: 'Iceberg D-28 (Mighty Cow)',
      lat: -61.4,
      lng: 68.2,
      length_km: 30,
      width_km: 20,
      area_sqkm: 600,
      drift_speed_knots: 0.8,
      drift_heading_deg: 65,
      hazard_radius_nm: 16,
      type: 'tabular_medium',
      danger_level: 'HIGH',
      detected_by: 'Sentinel-3 SLSTR',
      description: 'Calved from Amery Ice Shelf in East Antarctica. Moving along Antarctic Coastal Current.'
    },
    {
      id: 'b15_ab',
      name: 'Iceberg B-15 Remnant Cluster',
      lat: -64.2,
      lng: 173.8,
      length_km: 18,
      width_km: 12,
      area_sqkm: 210,
      drift_speed_knots: 0.95,
      drift_heading_deg: 315,
      hazard_radius_nm: 14,
      type: 'tabular_fragment',
      danger_level: 'MODERATE',
      detected_by: 'CryoSat-2 Altika',
      description: 'Remnant of massive B-15 Ross Ice Shelf iceberg calving.'
    },
    // Tactical iceberg clusters & growlers (danger to ships)
    {
      id: 'weddell_cluster_01',
      name: 'Weddell Sea Growler / Bergy-bit Field',
      lat: -64.5,
      lng: -52.0,
      length_km: 12,
      width_km: 8,
      area_sqkm: 96,
      drift_speed_knots: 0.6,
      drift_heading_deg: 15,
      hazard_radius_nm: 12,
      type: 'growler_field',
      danger_level: 'HIGH',
      detected_by: 'Marine X-band Ice Radar',
      description: 'Dense concentration of semi-submerged bergy bits, high hull puncture hazard.'
    },
    {
      id: 'drake_strait_01',
      name: 'Drake Passage Solitary Tabular Bergs',
      lat: -58.2,
      lng: -62.4,
      length_km: 15,
      width_km: 9,
      area_sqkm: 135,
      drift_speed_knots: 1.8,
      drift_heading_deg: 75,
      hazard_radius_nm: 15,
      type: 'tabular_medium',
      danger_level: 'HIGH',
      detected_by: 'Airborne Ice Reconnaissance',
      description: 'Freely drifting in ACC (Antarctic Circumpolar Current), strong wave wash.'
    },
    {
      id: 'peninsula_west_01',
      name: 'Bellingshausen Sea Pack Ice Edge',
      lat: -69.0,
      lng: -75.0,
      length_km: 40,
      width_km: 25,
      area_sqkm: 1000,
      drift_speed_knots: 0.4,
      drift_heading_deg: 260,
      hazard_radius_nm: 25,
      type: 'pack_ice_compression',
      danger_level: 'CRITICAL',
      detected_by: 'AMSR2 Sea Ice Radiometer',
      description: 'Heavy multi-year sea ice under compression from westerly gale.'
    }
  ];

  // Ship Profiles & Polar Classes
  const vesselProfiles = {
    'pc1_heavy_icebreaker': {
      id: 'pc1_heavy_icebreaker',
      name: 'Polar Class 1 Heavy Icebreaker (Arktika/Polar Star class)',
      polar_class: 'PC1',
      max_ice_thickness_m: 3.5,
      displacement_dwt: 28000,
      installed_power_mw: 36.0,
      service_speed_knots: 16.5,
      hull_friction_coeff: 0.085,
      propulsion: 'Triple Shaft Nuclear / Diesel-Electric',
      fuel_type: 'Ultra-Low Sulfur MGO / Hybrid',
      base_sfoc_g_kwh: 182, // Specific Fuel Oil Consumption (g/kWh)
      daily_hotel_load_tons: 2.8,
      cargo_capacity_teu: 120,
      description: 'Year-round operation in all polar waters. Capable of continuous ramming through 3m+ multi-year ice.'
    },
    'pc4_research_vessel': {
      id: 'pc4_research_vessel',
      name: 'Polar Class 4 Research Vessel (RRS Sir David Attenborough)',
      polar_class: 'PC4',
      max_ice_thickness_m: 2.0,
      displacement_dwt: 15000,
      installed_power_mw: 16.0,
      service_speed_knots: 14.0,
      hull_friction_coeff: 0.11,
      propulsion: 'Twin Rolls-Royce Controllable Pitch Propellers',
      fuel_type: 'Low-Sulfur Marine Gas Oil (LSMGO)',
      base_sfoc_g_kwh: 188,
      daily_hotel_load_tons: 1.9,
      cargo_capacity_teu: 80,
      description: 'Year-round in thick first-year ice which may include old ice inclusions.'
    },
    'pc6_expedition_cruise': {
      id: 'pc6_expedition_cruise',
      name: 'Polar Class 6 Expedition Cruise (Le Commandant Charcot class)',
      polar_class: 'PC6',
      max_ice_thickness_m: 1.5,
      displacement_dwt: 31000,
      installed_power_mw: 34.0,
      service_speed_knots: 17.5,
      hull_friction_coeff: 0.098,
      propulsion: 'Twin ABB Azipod VI Dual-Fuel LNG',
      fuel_type: 'Dual-Fuel LNG / Bio-MGO',
      base_sfoc_g_kwh: 165,
      daily_hotel_load_tons: 4.5,
      cargo_capacity_teu: 0,
      passengers: 245,
      description: 'Summer/autumn operation in medium first-year ice. High luxury hotel load.'
    },
    'ia_super_cargo': {
      id: 'ia_super_cargo',
      name: 'Finnish-Swedish 1A Super Polar Bulk Carrier',
      polar_class: '1A Super',
      max_ice_thickness_m: 1.0,
      displacement_dwt: 24000,
      installed_power_mw: 13.5,
      service_speed_knots: 13.0,
      hull_friction_coeff: 0.145,
      propulsion: 'Single Fixed-Pitch Slow-Speed 2-Stroke Diesel',
      fuel_type: 'VLSFO / MGO',
      base_sfoc_g_kwh: 175,
      daily_hotel_load_tons: 1.2,
      cargo_capacity_teu: 750,
      description: 'Ice-strengthened merchant vessel. Requires icebreaker escort in heavy pack ice.'
    }
  };

  // Generate a calibrated dataset of 1,200 Antarctic expedition voyages for model training
  function generateExpeditionDataset() {
    const dataset = [];
    const seed = 42;
    let s = seed;
    function rand() {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    }

    const classes = Object.keys(vesselProfiles);

    for (let i = 0; i < 1250; i++) {
      const vClassKey = classes[Math.floor(rand() * classes.length)];
      const profile = vesselProfiles[vClassKey];

      // Operating parameters
      const speed = +(4 + rand() * 14).toFixed(1); // 4 to 18 knots
      const ice_conc = +(rand() * 100).toFixed(1); // 0 to 100%
      const ice_thick = +(rand() * Math.min(profile.max_ice_thickness_m * 1.3, 3.2)).toFixed(2); // meters
      const swell = +(0.5 + rand() * 7.5).toFixed(1); // 0.5 to 8.0 meters
      const wind = +(5 + rand() * 55).toFixed(1); // 5 to 60 knots
      const temp = +(-35 + rand() * 38).toFixed(1); // -35°C to +3°C
      const compressive_ice = rand() > 0.7 ? Math.floor(1 + rand() * 3) : 0; // 0 to 3 scale
      const hull_friction = +(profile.hull_friction_coeff * (1 + (rand() - 0.5) * 0.15)).toFixed(3);
      const dwt = Math.round(profile.displacement_dwt * (0.8 + rand() * 0.4));

      // Calculate Physical Fuel Consumption via Hydrodynamic + Lindqvist formulation
      // 1. Open water calm resistance: R_ow = 0.5 * rho * V^2 * S * C_total
      const v_ms = speed * 0.514444;
      const r_ow_kn = (0.0018 * Math.pow(speed, 2.95) * (dwt / 10000) * 8.5);

      // 2. Weather added resistance (Wind & Swell)
      const r_weather_kn = (0.015 * Math.pow(wind / 10, 1.8) * Math.pow(swell, 1.4) * (dwt / 10000));

      // 3. Ice resistance (Lindqvist Model approximation)
      let r_ice_kn = 0;
      if (ice_conc > 5 && ice_thick > 0.05) {
        const conc_ratio = ice_conc / 100;
        const h = ice_thick;
        // Lindqvist formulation terms:
        const r_crush = 0.5 * 1000 * 9.81 * Math.pow(h, 2) * conc_ratio * 12;
        const r_break = 0.001 * 500000 * Math.pow(h, 1.5) * conc_ratio * 35 * (1 + 0.05 * v_ms);
        const r_sub = 1000 * 9.81 * Math.pow(h, 2) * conc_ratio * 18 * (1 + 0.4 * (v_ms / Math.sqrt(9.81 * h)));
        const r_compression = compressive_ice * 65 * conc_ratio * h;

        r_ice_kn = (r_crush + r_break + r_sub + r_compression) / 1000;
        r_ice_kn *= (hull_friction / 0.1);
      }

      // Total required shaft power (kW)
      const total_resistance_kn = r_ow_kn + r_weather_kn + r_ice_kn;
      const propulsive_efficiency = Math.max(0.45, 0.68 - (ice_conc / 100) * 0.18);
      const req_power_kw = (total_resistance_kn * v_ms) / propulsive_efficiency;

      // Engine load factor (capped at installed capacity)
      const engine_load = Math.min(1.0, req_power_kw / (profile.installed_power_mw * 1000));

      // Specific Fuel Oil Consumption (SFOC) curve with efficiency sweetspot at 80% load
      const load_penalty = 1 + Math.pow(Math.abs(engine_load - 0.8), 2) * 0.45;
      const actual_sfoc = profile.base_sfoc_g_kwh * load_penalty;

      // Fuel burn rate in Metric Tonnes per day (24 hours)
      const hourly_propulsion_kg = (req_power_kw * actual_sfoc) / 1000;
      const daily_propulsion_tons = (hourly_propulsion_kg * 24) / 1000;
      const daily_fuel_tons = +(daily_propulsion_tons + profile.daily_hotel_load_tons + (rand() - 0.5) * 1.5).toFixed(2);

      // Ice Hazard Index (0-100%)
      const speed_risk = Math.min(30, Math.pow(speed / 12, 2) * 18);
      const ice_mass_risk = Math.min(45, (ice_conc / 100) * (ice_thick / profile.max_ice_thickness_m) * 45);
      const sea_risk = Math.min(25, (swell / 8) * 15 + (wind / 60) * 10);
      const hazard_index = Math.min(100, Math.max(2, Math.round(speed_risk + ice_mass_risk + sea_risk + compressive_ice * 8)));

      // EEOI (Energy Efficiency Operational Indicator - g CO2 / tonne-nm)
      const co2_tons_daily = daily_fuel_tons * 3.206;
      const distance_daily_nm = speed * 24;
      const cargo_dwt = dwt * 0.7;
      const eeoi = +((co2_tons_daily * 1000000) / (cargo_dwt * distance_daily_nm)).toFixed(2);

      dataset.push({
        id: `EXP-${1000 + i}`,
        vessel_class: vClassKey,
        polar_class: profile.polar_class,
        speed_knots: speed,
        ice_concentration_pct: ice_conc,
        ice_thickness_m: ice_thick,
        compressive_ice_scale: compressive_ice,
        swell_height_m: swell,
        wind_knots: wind,
        ambient_temp_c: temp,
        hull_friction_coeff: hull_friction,
        displacement_dwt: dwt,
        engine_load_pct: +(engine_load * 100).toFixed(1),
        resistance_kn: +total_resistance_kn.toFixed(1),
        fuel_consumption_t_day: Math.max(2.5, daily_fuel_tons),
        collision_hazard_index: hazard_index,
        eeoi_g_co2_ton_nm: eeoi
      });
    }

    return dataset;
  }

  // Pre-configured route templates across Antarctica
  const routeTemplates = [
    {
      id: 'drake_to_palmer',
      name: 'Ushuaia to Palmer Station (Antarctic Peninsula)',
      origin: 'ushuaia',
      destination: 'palmer',
      total_dist_direct_nm: 640,
      description: 'Transits Drake Passage into the Gerlache Strait with high swell and drifting growlers.'
    },
    {
      id: 'ushuaia_to_rothera',
      name: 'Ushuaia to Rothera Research Base',
      origin: 'ushuaia',
      destination: 'rothera',
      total_dist_direct_nm: 890,
      description: 'Passes west of Graham Land, navigating Marguerite Bay fast ice and pack ice.'
    },
    {
      id: 'hobart_to_mcmurdo',
      name: 'Hobart to McMurdo Station (Ross Sea Route)',
      origin: 'hobart',
      destination: 'mcmurdo',
      total_dist_direct_nm: 2350,
      description: 'Long voyage through the Southern Ocean into the Ross Sea mega-iceberg zone and polynya.'
    },
    {
      id: 'punta_to_halley',
      name: 'Punta Arenas to Halley VI (Weddell Sea Ice Alley)',
      origin: 'punta_arenas',
      destination: 'halley_vi',
      total_dist_direct_nm: 1650,
      description: 'Crosses the dangerous Weddell Sea gyre, home to mega-iceberg A23a and severe compressive ice.'
    }
  ];

  return {
    stations,
    icebergs,
    vesselProfiles,
    routeTemplates,
    initialDataset: generateExpeditionDataset()
  };
})();

// Export to window
if (typeof window !== 'undefined') {
  window.POLAR_DATA = POLAR_DATA;
}
