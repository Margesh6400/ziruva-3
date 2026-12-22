import { notFound } from "next/navigation";
import { products } from "@/data/products";
import { siteUrl } from "@/data/site";
import { JsonLd, pageMetadata, productDetails } from "../../seo";
import ProductClient from "./ProductClient";

type Props = { params: Promise<{ id: string }> };

export function generateStaticParams() {
  return products.map(({ id }) => ({ id }));
}

async function getProduct(params: Props["params"]) {
  const { id } = await params;
  return products.find((product) => product.id === id) ?? notFound();
}

export async function generateMetadata({ params }: Props) {
  const product = await getProduct(params);
  return pageMetadata(
    `/product/${product.id}`,
    `${product.name} Leather Handbag · ${product.collection} | ZIRUVA`,
    productDetails(product).description,
    product,
  );
}

export default async function ProductPage({ params }: Props) {
  const product = await getProduct(params);
  const { url, image, price } = productDetails(product);
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Product",
        "@id": url + "#product",
        url, image,
        name: product.name,
        description: product.narrative,
        identifier: product.specs.serial,
        brand: { "@type": "Brand", name: "ZIRUVA" },
        material: product.specs.material,
        countryOfAssembly: "IT",
        offers: {
          "@type": "Offer",
          url, price, priceCurrency: "GBP",
          itemCondition: "https://schema.org/NewCondition",
          seller: { "@id": siteUrl + "/#organization" },
          shippingDetails: {
            "@type": "OfferShippingDetails",
            shippingDestination: { "@type": "DefinedRegion", addressCountry: "GB" },
            shippingRate: { "@type": "MonetaryAmount", value: 0, currency: "GBP" },
          },
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "ZIRUVA", item: siteUrl },
          { "@type": "ListItem", position: 2, name: "Collection", item: siteUrl + "/collection" },
          { "@type": "ListItem", position: 3, name: product.name, item: url },
        ],
      },
    ],
  };

  return (
    <>
      <JsonLd data={data} />
      <ProductClient product={product} />
    </>
  );
}
