import { products } from "@/data/products";
import { siteUrl } from "@/data/site";
import { productDetails } from "../seo";

export const dynamic = "force-static";

export function GET() {
  const lines = products.map((product) => {
    const { url, image, price, description } = productDetails(product);
    return JSON.stringify({
      item_id: product.id,
      title: `ZIRUVA ${product.name} Leather Handbag`,
      description: `${product.narrative} ${description}`,
      url,
      brand: "ZIRUVA",
      seller_name: "ZIRUVA",
      seller_url: siteUrl,
      image_url: image,
      price: price + " GBP",
      availability: "unknown",
      target_countries: ["GB"],
      store_country: "GB",
      material: product.specs.material,
      accepts_returns: true,
      return_deadline_in_days: 14,
      return_policy: siteUrl + "/refund-policy",
      is_eligible_search: true,
      is_eligible_checkout: false,
    });
  });
  return new Response(lines.join("\n") + "\n", {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8" },
  });
}
