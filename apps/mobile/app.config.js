// Añade la ruta base solo al exportar la versión web que sirve el panel en /app
// (EXPO_BASE_URL=/app). Las apps de iOS y Android no la usan.
module.exports = ({ config }) => ({
  ...config,
  experiments: {
    ...config.experiments,
    ...(process.env.EXPO_BASE_URL ? { baseUrl: process.env.EXPO_BASE_URL } : {}),
  },
});
