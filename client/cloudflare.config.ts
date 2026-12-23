import { defineConfig } from "cf/config";

/**
 * Secret-like files were detected but not read or migrated: .env, .env.example. Only `secrets.required` entries are migrated.
 * @see https://developers.cloudflare.com/workers/configuration/secrets/
 */

export default defineConfig({
	worker: {
		name: "mauli-mess-erp",
		compatibilityDate: "2026-12-23",
		assets: {
			notFoundHandling: "single-page-application",
		},
	},
});
