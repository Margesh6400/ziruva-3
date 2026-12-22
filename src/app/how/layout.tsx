import { pageMetadata } from "../seo";

export const metadata = {
  ...pageMetadata(
    "/how",
    "How Our Leather Handbags Are Made | ZIRUVA",
    "Follow the 128 steps behind a ZIRUVA handbag, from selecting Italian leather to hand stitching and finishing the edges.",
  ),
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
