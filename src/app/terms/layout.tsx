import { pageMetadata } from "../seo";

export const metadata = {
  ...pageMetadata(
    "/terms",
    "Terms & Conditions | ZIRUVA",
    "Read the terms for ordering from ZIRUVA, including payment, UK delivery and returns.",
  ),
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
