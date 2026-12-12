/**
 * Builds the web version for showing the client: same app, plus the
 * Customer / Driver / Admin demo buttons on the sign-in page.
 * Output goes to ../dist. The Play Store build is not affected.
 *
 *   npm run build:demo
 */
const { spawnSync } = require("child_process");
const path = require("path");

const result = spawnSync("npx", ["expo", "export", "--platform", "web", "--clear"], {
  cwd: path.resolve(__dirname, ".."),
  stdio: "inherit",
  shell: process.platform === "win32",
  env: { ...process.env, EXPO_PUBLIC_DEMO_ROLES: "1" },
});
process.exit(result.status ?? 1);
