import { bindings, defineConfig } from "cf/config";

/**
 * Secret-like files were detected but not read or migrated: .env, .env.example, dist/server/.dev.vars. Only `secrets.required` entries are migrated.
 * @see https://developers.cloudflare.com/workers/configuration/secrets/
 */

export default defineConfig({
	worker: {
		name: "te-history",
		compatibilityDate: "2026-08-28",
		compatibilityFlags: [
			"nodejs_compat",
			"global_fetch_strictly_public",
		],
		entrypoint: "@astrojs/cloudflare/entrypoints/server",
		observability: {
			enabled: true,
		},
		assets: {
			notFoundHandling: "404-page",
			runWorkerFirst: [
				"/search",
				"/search/",
				"/images",
				"/images/",
				"/documents",
				"/documents/*",
				"/research",
				"/research/*",
				"/organizations",
				"/organizations/",
				"/properties",
				"/properties/",
				"/businesses",
				"/businesses/",
			],
		},
		env: {
			ASSETS: bindings.assets(),
		},
	},
});
