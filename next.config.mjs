/**
 * Next.js configuration.
 *
 * Written as `.mjs` rather than `.ts` on purpose: this file is read again at
 * container start-up by `next start`, and a plain ES module needs no TypeScript
 * toolchain present in the production image.
 *
 * @type {import('next').NextConfig}
 */
const config = {
  serverExternalPackages: ["sharp", "better-sqlite3", "@prisma/adapter-better-sqlite3"],

  // Next.js otherwise writes AGENTS.md / CLAUDE.md into the repository root on
  // every dev start; this project keeps its documentation in README.md.
  agentRules: false,

  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "geolocation=(), microphone=()" },
        ],
      },
    ];
  },
};

export default config;
