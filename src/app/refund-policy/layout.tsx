import { pageMetadata } from "../seo";

export const metadata = {
  ...pageMetadata(
    "/refund-policy",
    "Returns & Refunds | ZIRUVA",
    "Check the 14-day return window, packaging requirements and how to request a return, exchange or refund from ZIRUVA.",
  ),
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
