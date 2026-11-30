/** @param {{ config: import('expo/config').ExpoConfig }} ctx */
module.exports = ({ config }) => {
  const baseUrl = process.env.EXPO_PUBLIC_BASE_URL?.trim();

  if (!baseUrl) {
    return config;
  }

  return {
    ...config,
    experiments: {
      ...config.experiments,
      baseUrl,
    },
  };
};
