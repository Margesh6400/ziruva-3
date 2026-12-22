import { pageMetadata } from "../seo";

export const metadata = {
  ...pageMetadata(
    "/checkout",
    "Checkout | ZIRUVA",
    "Review your ZIRUVA order and delivery details.",
  ),
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
