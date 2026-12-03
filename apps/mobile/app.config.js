// Añade la ruta base solo al exportar la versión web que sirve el panel en /app
// (EXPO_BASE_URL=/app). Las apps de iOS y Android no la usan.
// En la demostración (EXPO_PUBLIC_DEMO=1) todo va en un solo archivo, sin pantallas cargadas aparte.
const demo = process.env.EXPO_PUBLIC_DEMO === "1";

module.exports = ({ config }) => ({
  ...config,
  plugins: demo
    ? config.plugins.map((p) => (p === "expo-router" ? ["expo-router", { asyncRoutes: { web: false, default: false } }] : p))
    : config.plugins,
  experiments: {
    ...config.experiments,
    ...(process.env.EXPO_BASE_URL ? { baseUrl: process.env.EXPO_BASE_URL } : {}),
  },
});
