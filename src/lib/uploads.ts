import path from "node:path";

export function getUploadsDir(): string {
  const configuredDb = process.env.DATABASE_PATH?.trim();
  const baseDir = configuredDb
    ? path.dirname(
        path.isAbsolute(configuredDb)
          ? configuredDb
          : path.resolve(process.cwd(), configuredDb),
      )
    : path.resolve(process.cwd(), "data");
  return path.join(baseDir, "uploads");
}
