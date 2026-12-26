import { createFileRoute } from "@tanstack/react-router";

// The page the Service Worker stores and answers reader URLs with when the network is unavailable.
// ssr: false keeps it free of content: the client sees that the URL isn't this route, then loads the
// requested chapter itself (from offline-books when offline).
export const Route = createFileRoute("/offline-shell")({
  ssr: false,
  staticData: { sitemap: false },
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  component: () => null,
});
