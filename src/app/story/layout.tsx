import { pageMetadata } from "../seo";

export const metadata = {
  ...pageMetadata(
    "/story",
    "Our Story | ZIRUVA",
    "Discover the London design studio and Italian craftsmanship behind ZIRUVA leather handbags.",
  ),
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
