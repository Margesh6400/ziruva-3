import type { Metadata } from "next";
import { products, type Product } from "@/data/products";
import { siteUrl } from "@/data/site";

export function pageMetadata(
  path: string,
  title: string,
  description: string,
  { image, alt } = products[0],
): Metadata {
  const url = siteUrl + path;
  const images = [{ url: siteUrl + image, alt }];
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: {
      type: "website", siteName: "ZIRUVA", locale: "en_GB",
      url, title, description, images,
    },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

export function productDetails(product: Product) {
  const amount = Number(product.price.replace(/^£\s*/, ""));
  if (!Number.isFinite(amount) || amount <= 0) throw new Error(`Invalid price for ${product.id}`);
  return {
    url: `${siteUrl}/product/${product.id}`,
    image: siteUrl + product.image,
    price: amount.toFixed(2),
    description: `${product.specs.material}. ${product.specs.dimensions}. Made in ${product.specs.origin.split(" · ")[0]}. £${amount} with free UK standard delivery.`,
  };
}

export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
