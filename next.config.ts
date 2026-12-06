import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 80 además de 75: renueva la caché de next/image tras reemplazar los PNG de mascotas.
  images: { qualities: [75, 80] },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
