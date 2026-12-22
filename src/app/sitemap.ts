import type { MetadataRoute } from "next";
import { products } from "@/data/products";
import { siteUrl } from "@/data/site";
import { productDetails } from "./seo";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...["/", "/collection", "/story", "/how", "/terms", "/refund-policy"]
      .map((path) => ({ url: siteUrl + path })),
    ...products.map((product) => {
      const { url, image } = productDetails(product);
      return { url, images: [image] };
    }),
  ];
}
