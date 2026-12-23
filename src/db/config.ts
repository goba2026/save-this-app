// Locally we use a SQLite file. In production, set DATABASE_URL to a hosted
// libSQL database (e.g. Turso) and DATABASE_AUTH_TOKEN to its token.
export function databaseConfig() {
  return {
    url: process.env.DATABASE_URL || "file:data/save-this.db",
    authToken: process.env.DATABASE_AUTH_TOKEN || undefined,
  };
}
