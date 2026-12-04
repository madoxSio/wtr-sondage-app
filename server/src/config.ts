const adminToken = process.env.ADMIN_TOKEN;

if (!adminToken) {
  throw new Error("ADMIN_TOKEN environment variable is required");
}

export const ADMIN_TOKEN = adminToken;
export const PORT = Number(process.env.SERVER_PORT ?? 4000);
export const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN ?? "http://localhost:3000";
export const ROOMS: readonly string[] = ["Turing", "Lovelace", "Hopper"];
