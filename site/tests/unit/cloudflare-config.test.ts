import { describe, expect, it } from "vitest";
import config from "../../cloudflare.config";

type Text = { type: string; value: string };

function workerEnv(mode: string) {
  const resolved = typeof config === "function" ? config({ mode, isPreview: false }) : config;
  return resolved.worker!.env as Record<string, Text | { type: string; name?: string }>;
}

describe("cloudflare.config.ts", () => {
  it("serves images from the media domain outside development", () => {
    for (const mode of ["production", "preview"]) {
      const env = workerEnv(mode);
      expect(env.MEDIA_BASE_URL).toMatchObject({ type: "text", value: "https://libra-media.zifter.dev" });
      expect(env.DEV_MEDIA).toMatchObject({ type: "text", value: "0" });
    }
  });

  it("serves images from the local bucket in development", () => {
    const env = workerEnv("development");
    expect(env.MEDIA_BASE_URL).toMatchObject({ type: "text", value: "/dev-media" });
    expect(env.DEV_MEDIA).toMatchObject({ type: "text", value: "1" });
  });

  it("binds only the public bucket", () => {
    const env = workerEnv("production");
    expect(env.BOOKS).toMatchObject({ type: "r2", name: "libra-books" });
    expect(JSON.stringify(env)).not.toContain("libra-sources");
  });
});
