import { products } from "@/data/products";
import { instagram, siteUrl } from "@/data/site";
import { productDetails } from "../seo";

export const dynamic = "force-static";

export function GET() {
  const items = products.map((product) => {
    const { url, description } = productDetails(product);
    return `- [${product.name}](${url}) — ${product.collection}. ${description}`;
  });
  return new Response(`# ZIRUVA

> ZIRUVA designs leather handbags in London and makes them in Italy.

## [Handbag collection](${siteUrl}/collection)

${items.join("\n")}

## Brand and customer service

- [Our story](${siteUrl}/story)
- [How the handbags are made](${siteUrl}/how)
- [Terms and UK delivery](${siteUrl}/terms)
- [Returns and refunds](${siteUrl}/refund-policy)
- [Instagram @ziruva.uk](${instagram})
- Contact: ziruva.co@gmail.com
`);
}
