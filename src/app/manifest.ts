import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Gia sư 1-1 · 4 kỹ năng (Nghe · Nói · Đọc · Viết)",
    short_name: "Gia sư 1-1",
    description:
      "Theo dõi tiến độ dạy học 1-1, đánh giá đầu vào, ghi chú và bài làm học sinh.",
    start_url: "/",
    display: "standalone",
    background_color: "#F8FAFC",
    theme_color: "#0F766E",
    lang: "vi",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
