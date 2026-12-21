import path from "node:path";

export const DATA_ROOT = path.join(process.cwd(), "data", "local");
export const DB_PATH = path.join(DATA_ROOT, "db.json");
export const FILES_ROOT = path.join(DATA_ROOT, "files");
export const SESSION_COOKIE = "choir_session";
