import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "VYBEX — Custom Streetwear & DTF T-Shirt Studio",
    short_name: "VYBEX",
    description:
      "Design custom Regular and Oversized streetwear T-shirts with roll-based DTF printing and live quality checks.",
    start_url: "/",
    display: "standalone",
    background_color: "#0A0A0A",
    theme_color: "#0A0A0A",
  };
}
