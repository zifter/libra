import { bindings, defineConfig } from "cf/config";

// `astro dev` runs in the "development" mode: images are served by the Worker
// from the local R2 bucket (/dev-media). Every other mode (build, preview,
// deploy) uses the production media domain.
export default defineConfig(({ mode }) => {
	const devMedia = mode === "development";
	return {
		worker: {
			name: "libra",
			compatibilityDate: "2026-12-01",
			compatibilityFlags: ["nodejs_compat"],
			entrypoint: "@astrojs/cloudflare/entrypoints/server",
			workersDev: true,
			previewUrls: false,
			observability: {
				enabled: true,
			},
			domains: ["libra.zifter.dev"],
			env: {
				MEDIA_BASE_URL: bindings.text(devMedia ? "/dev-media" : "https://libra-media.zifter.dev"),
				DEV_MEDIA: bindings.text(devMedia ? "1" : "0"),
				// Public catalog bucket. The private libra-sources bucket is deliberately not bound.
				BOOKS: bindings.r2({
					name: "libra-books",
				}),
				ASSETS: bindings.assets(),
			},
		},
	};
});
