// @ts-check
import { defineConfig } from "astro/config";

const repository = process.env.GITHUB_REPOSITORY?.split("/")[1];
const owner = process.env.GITHUB_REPOSITORY_OWNER;
const pages = process.env.GITHUB_PAGES === "true" && Boolean(repository && owner);

export default defineConfig({
  site: pages ? `https://${owner}.github.io` : undefined,
  base: pages ? `/${repository}` : "/",
  server: {
    port: 41821,
    host: true,
  },
  preview: {
    port: 41821,
    host: true,
  },
});
