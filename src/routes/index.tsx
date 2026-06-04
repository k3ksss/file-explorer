import { createFileRoute } from "@tanstack/react-router";
import { App } from "@/App";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "File Explorer" },
      { name: "description", content: "Browse project files and folders." },
      { property: "og:title", content: "File Explorer" },
      { property: "og:description", content: "Browse project files and folders." },
    ],
  }),
  component: Index,
});

function Index() {
  return <App />;
}
