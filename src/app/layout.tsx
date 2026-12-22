import type { Metadata } from "next";
import "./globals.css";
import { siteUrl, instagram } from "@/data/site";
import { JsonLd, pageMetadata } from "./seo";
import SecurityLayer from "@/components/SecurityLayer";
import { CartProvider } from "@/context/CartContext";
import CartDrawer from "@/components/CartDrawer";

const description = "Explore ZIRUVA leather handbags designed in London and handcrafted in Italy. Discover limited editions and numbered pieces with free UK standard delivery.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  ...pageMetadata("/", "ZIRUVA | Luxury Leather Handbags Designed in London", description),
  applicationName: "ZIRUVA",
  appleWebApp: { title: "ZIRUVA", statusBarStyle: "black-translucent", capable: true },
  robots: {
    index: true, follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
  category: "fashion",
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "OnlineStore",
      "@id": siteUrl + "/#organization",
      name: "ZIRUVA",
      alternateName: "Maison ZIRUVA",
      url: siteUrl,
      logo: siteUrl + "/images/logo/z.png",
      email: "ziruva.co@gmail.com",
      sameAs: [instagram, "https://ziruva.co", "https://ziruva.uk"],
      description,
      address: { "@type": "PostalAddress", addressLocality: "London", addressCountry: "GB" },
      hasMerchantReturnPolicy: {
        "@type": "MerchantReturnPolicy",
        applicableCountry: "GB",
        returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
        merchantReturnDays: 14,
        merchantReturnLink: siteUrl + "/refund-policy",
      },
    },
    {
      "@type": "WebSite",
      "@id": siteUrl + "/#website",
      url: siteUrl,
      name: "ZIRUVA",
      publisher: { "@id": siteUrl + "/#organization" },
      inLanguage: "en-GB",
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-GB">
      <body>
        <JsonLd data={jsonLd} />
        <noscript>
          <style>{`.site-loader { display: none !important; }
            main { visibility: visible !important; cursor: auto !important; }
            main [style*="opacity:0;"], main [style$="opacity:0"] { opacity: 1 !important; }`}</style>
        </noscript>
        <CartProvider>
          <SecurityLayer />
          <CartDrawer />
          {children}
        </CartProvider>
      </body>
    </html>
  );
}
