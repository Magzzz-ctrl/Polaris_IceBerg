# POLARIS-AI: Antarctic Iceberg Navigation & Ship Fuel Optimization Platform

POLARIS-AI is an advanced, high-performance web-based maritime navigation and decarbonization platform designed for polar expeditions in the Southern Ocean and Antarctica. It combines polar hydrodynamic physics (Lindqvist Ice Resistance Model), real-time sensor telemetry, and an **interactive in-browser Machine Learning Studio** where maritime operators can train neural networks directly on Antarctic expedition datasets.

---

## 🌟 Key Capabilities

### 1. 🧭 Tactical Antarctic Bridge & Iceberg Navigation
- **Antarctic Polar Cartography**: Dark-mode maritime map centered on the Southern Ocean (Drake Passage, Weddell Sea, Ross Sea, Amundsen Sea).
- **Dynamic Iceberg Tracking**: Tracks mega-icebergs (including **A23a**, **A-76A**, **D-28**, and **B-15 remnants**) with real-time drift vectors, dimensions, and danger exclusion zones.
- **Tactical Canvas Radar HUD**: Rotating acoustic radar sweep with range rings (8, 16, 24 NM), real-time contact detection, and Web Audio synthesized sonar pings.
- **Multi-Objective Polar Routing**:
  - 🌱 **AI Eco-Route**: Navigates through leads and polynyas, minimizing total fuel burn and engine strain.
  - ⚡ **Direct Route**: Shortest geographical distance, incurring high ice resistance and collision risk.
  - 🛡️ **Safety Perimeter**: Wide detour avoiding all iceberg drift corridors.

### 2. 🧠 In-Browser Machine Learning Studio
- **Pre-Loaded Antarctic Dataset**: Over **1,250 calibrated expedition voyage records** spanning Polar Classes PC1 through PC7, cargo carriers, and expedition cruise ships.
- **Deep Neural Network (Multi-Layer Perceptron)**:
  - Input Features: Speed Over Ground, Ice Concentration, Ice Thickness, Compressive Ice Scale, Swell Height, Wind Speed, Hull Friction, Displacement (DWT).
  - Multi-target Output: Daily Fuel Burn (MT/day) & Ice Hazard Index (0-100%).
  - Configurable Hyperparameters: Epochs (10–150), Learning Rate, Batch Size, Hidden Layer Neurons.
- **Live Convergence Visualizer**:
  - Live animated loss curve drawn on HTML5 Canvas showing training MSE and validation MSE dropping epoch-by-epoch.
  - Evaluation scorecard displaying $R^2$ score (>0.95), Mean Absolute Error (MAE), and RMSE.
- **Feature Sensitivity Breakdown**: Visual bar chart ranking which polar factors drive fuel burn (Speed³ > Ice Thickness > Hull Friction > Swell).
- **Continuous Learning**: One-click logging of live voyage telemetry directly into the training set and instant model retraining.

### 3. ⛽ Fuel Efficiency & IMO Decarbonization
- **Lindqvist & Holtrop-Mennen Resistance Models**: Realistic physics calculations combining open-water hydrodynamic resistance ($V^3$), weather added resistance (swell and wind), and Lindqvist ice crushing/breaking/submersion forces.
- **IMO Carbon Intensity Indicator (CII)**: Real-time rating (A through E) and Energy Efficiency Operational Indicator (EEOI).
- **Decarbonization Comparison Matrix**: Quantifies bunker fuel savings (MT), monetary cost savings ($), and $CO_2$ emissions averted by adopting AI eco-routes.
- **AI Eco-Steaming Advisor**: Dynamically calculates the optimal transit speed in knots to minimize specific fuel oil consumption (SFOC) for the current ice thickness.

### 4. 📡 Real-Time Telemetry & Environmental Simulator
- **Live Sensor Streams**: Speed, Ice Concentration, Ice Thickness, Compressive Ridges, Swell Height, Wind, and Temperature.
- **Simulation Speeds**: 1x real-time, 5x speed, and 20x accelerated transit.
- **Automatic Proximity Warnings**: Sonar alarm triggers when entering within an iceberg's hazardous drift perimeter.

---

## 🚀 Quick Start & Launch

1. **Launch in Browser**:
   - Double-click `launch.bat` in the project root directory, or open `index.html` directly in **Microsoft Edge**, **Google Chrome**, or any modern web browser.
2. **Zero Dependencies Required**:
   - Runs 100% locally and offline via modern Web APIs, ES6 modules, and HTML5 Canvas.

---

## 📁 File Structure

```
ice berg/
├── index.html          # Main Tactical Bridge & ML Studio Interface
├── launch.bat          # One-click Windows launcher
├── README.md           # Documentation & user guide
├── css/
│   └── styles.css      # Polar glassmorphic theme, HUD styling, radar canvas
└── js/
    ├── data.js         # Antarctic research stations, icebergs & 1,250-row expedition dataset
    ├── physics.js      # Lindqvist ice resistance, hydrodynamics & IMO CII
    ├── audio.js        # Web Audio API sonar sweep and alarm synthesizer
    ├── ml-engine.js    # In-browser Deep Neural Network & Adam optimizer
    ├── map.js          # Leaflet Antarctic cartography, radar HUD & route plotter
    ├── telemetry.js    # Real-time sensor feeder, simulator & waypoint stepper
    └── app.js          # Application coordinator & event bindings
```

---

## 🔬 Mathematical Physics & ML Model Summary

### 1. Lindqvist Ice Resistance Formulation
$$R_{\text{ice}} = (R_c + R_b + R_s) \cdot (1 + C_{\text{compression}})$$
- $R_c$: Crushing resistance at the stem waterline.
- $R_b$: Breaking resistance of the ice sheet by bending flexure.
- $R_s$: Submersion resistance from displacing broken floes down the hull.

### 2. Fuel Consumption & Engine Load
$$P_{\text{req}} = \frac{R_{\text{total}} \cdot V}{\eta_{\text{prop}}}$$
$$\text{Fuel Rate (MT/day)} = \frac{P_{\text{req}} \cdot \text{SFOC}_{\text{dynamic}} \cdot 24}{10^6} + \text{Hotel Load}$$

### 3. Neural Network Architecture
$$\hat{y} = W_3 \cdot \text{LeakyReLU}(W_2 \cdot \text{LeakyReLU}(W_1 \cdot \tilde{x} + b_1) + b_2) + b_3$$
Optimized using mini-batch Adam gradient descent with $L_2$ weight decay regularization.
