import fs from "fs";
import path from "path";
import { INITIAL_SEED_DATA } from "./seed-data";
import { DatabaseSchema } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "nikdarman-db.json");

let writeQueue: Promise<void> = Promise.resolve();

function ensureDbInitialized(): DatabaseSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (!fs.existsSync(DB_PATH)) {
    const initialJson = JSON.stringify(INITIAL_SEED_DATA, null, 2);
    fs.writeFileSync(DB_PATH, initialJson, "utf-8");
    return structuredClone(INITIAL_SEED_DATA);
  }

  try {
    const raw = fs.readFileSync(DB_PATH, "utf-8");
    const parsed = JSON.parse(raw) as DatabaseSchema;
    if (!parsed.doctors || !parsed.appointments || !parsed.patients) {
      fs.writeFileSync(
        DB_PATH,
        JSON.stringify(INITIAL_SEED_DATA, null, 2),
        "utf-8"
      );
      return structuredClone(INITIAL_SEED_DATA);
    }
    return parsed;
  } catch {
    fs.writeFileSync(
      DB_PATH,
      JSON.stringify(INITIAL_SEED_DATA, null, 2),
      "utf-8"
    );
    return structuredClone(INITIAL_SEED_DATA);
  }
}

export function readDb(): DatabaseSchema {
  return ensureDbInitialized();
}

export async function mutateDb<T>(
  mutator: (db: DatabaseSchema) => T | Promise<T>
): Promise<T> {
  let result!: T;
  let errorCaught: unknown = null;

  writeQueue = writeQueue.then(async () => {
    try {
      const db = ensureDbInitialized();
      result = await mutator(db);
      const tempPath = `${DB_PATH}.tmp`;
      fs.writeFileSync(tempPath, JSON.stringify(db, null, 2), "utf-8");
      fs.renameSync(tempPath, DB_PATH);
    } catch (err) {
      errorCaught = err;
    }
  });

  await writeQueue;
  if (errorCaught) {
    throw errorCaught;
  }
  return result;
}
