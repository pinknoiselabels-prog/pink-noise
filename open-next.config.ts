import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Keep the cache in the Worker runtime. No R2 bucket or paid storage is created.
export default defineCloudflareConfig({});
