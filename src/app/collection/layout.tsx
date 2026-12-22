import { products } from "@/data/products";
import { JsonLd, pageMetadata, productDetails } from "../seo";

export const metadata = pageMetadata(
  "/collection",
  "Leather Handbag Collection | ZIRUVA",
  "Shop ZIRUVA leather handbags from La Signature, Hero and L'Édition. Compare materials, dimensions and prices across the collection. Free UK standard delivery.",
);

export default function CollectionLayout({ children }: { children: React.ReactNode }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "ZIRUVA leather handbags",
    itemListElement: products.map((product, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: product.name,
      url: productDetails(product).url,
    })),
  };
  return (
    <>
      <JsonLd data={data} />
      {children}
    </>
  );
}
