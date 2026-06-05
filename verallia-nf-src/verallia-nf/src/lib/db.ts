import Database from "@tauri-apps/plugin-sql";
import { appDataDir, join } from "@tauri-apps/api/path";
import { copyFile, exists, readFile, remove } from "@tauri-apps/plugin-fs";

export type NotaFiscal = {
  id: string;
  numero: string;
  data: string;       // ISO string
  valor: number;      // em reais (float)
};

type NotaFiscalRow = {
  id: string;
  numero: string;
  data: string;
  valor: number;
};

type TableColumn = {
  name: string;
};

const DB_FILE_NAME = "estoque.db";
const DB_URL = `sqlite:./${DB_FILE_NAME}`;

let db: Database | null = null;

function notifyChanged() {
  window.dispatchEvent(new CustomEvent("estoque:changed"));
}

async function initSchema(database: Database) {
  console.log("[db:initSchema] garantindo tabelas SQLite");

  await database.execute(
    `CREATE TABLE IF NOT EXISTS notas_fiscais (
      id TEXT PRIMARY KEY,
      numero TEXT NOT NULL,
      data TEXT NOT NULL,
      valor REAL NOT NULL DEFAULT 0
    )`
  );

  const cols = await database.select<TableColumn[]>("PRAGMA table_info(notas_fiscais)");
  console.log("[db:initSchema] colunas notas_fiscais:", cols.map((c) => c.name));
}

export async function getDb() {
  if (!db) {
    db = await Database.load(DB_URL);
    await initSchema(db);
  }
  return db;
}

export async function closeDb(): Promise<void> {
  if (!db) return;
  try {
    await db.execute("PRAGMA wal_checkpoint(TRUNCATE)");
  } catch (error) {
    console.warn("[db:closeDb] nao foi possivel executar checkpoint:", error);
  }
  await db.close();
  db = null;
}

export async function reopenDb(): Promise<void> {
  db = null;
  await getDb();
  notifyChanged();
}

export async function getDbFilePath(): Promise<string> {
  return join(await appDataDir(), DB_FILE_NAME);
}

async function getDbSidecarPaths(): Promise<string[]> {
  const dbPath = await getDbFilePath();
  return [`${dbPath}-wal`, `${dbPath}-shm`, `${dbPath}-journal`];
}

async function removeIfExists(path: string) {
  if (await exists(path)) {
    await remove(path);
  }
}

async function validateSqliteFile(path: string): Promise<void> {
  const bytes = await readFile(path);
  const header = new TextDecoder().decode(bytes.slice(0, 16));
  if (header !== "SQLite format 3\0") {
    throw new Error("Arquivo selecionado nao e um banco SQLite valido");
  }

  const tempName = `restore-validate-${Date.now()}.db`;
  const tempPath = await join(await appDataDir(), tempName);
  await removeIfExists(tempPath);
  await copyFile(path, tempPath);

  const validationDb = await Database.load(`sqlite:./${tempName}`);
  try {
    const rows = await validationDb.select<Array<{ integrity_check: string }>>(
      "PRAGMA integrity_check"
    );
    if (rows[0]?.integrity_check !== "ok") {
      throw new Error("Falha no integrity_check do SQLite");
    }
  } finally {
    await validationDb.close();
    await removeIfExists(tempPath);
  }
}

export async function createDatabaseBackup(destinationPath: string): Promise<void> {
  const dbPath = await getDbFilePath();
  await closeDb();
  try {
    await copyFile(dbPath, destinationPath);
    console.log("[Backup] backup criado", { origem: dbPath, destino: destinationPath });
  } finally {
    await getDb();
  }
}

export async function restoreDatabaseBackup(sourcePath: string): Promise<void> {
  console.log("[Backup] restauracao iniciada", sourcePath);
  await validateSqliteFile(sourcePath);

  const dbPath = await getDbFilePath();
  if (sourcePath.toLowerCase() === dbPath.toLowerCase()) {
    throw new Error("O arquivo selecionado ja e o banco atual");
  }

  await closeDb();
  try {
    for (const sidecarPath of await getDbSidecarPaths()) {
      await removeIfExists(sidecarPath);
    }
    await copyFile(sourcePath, dbPath);
    await reopenDb();
    console.log("[Backup] banco restaurado", { origem: sourcePath, destino: dbPath });
  } catch (error) {
    db = null;
    throw error;
  }
}

// ── Notas Fiscais ──────────────────────────────────────────────────────────

export async function getNotasFiscais(): Promise<NotaFiscal[]> {
  const database = await getDb();
  const rows = await database.select<NotaFiscalRow[]>(
    "SELECT id, numero, data, valor FROM notas_fiscais ORDER BY data DESC"
  );
  return rows.map((r) => ({
    id: r.id,
    numero: r.numero,
    data: r.data,
    valor: r.valor,
  }));
}

export async function createNotaFiscal(
  nf: Omit<NotaFiscal, "id">
): Promise<NotaFiscal> {
  const database = await getDb();
  const id = crypto.randomUUID();
  await database.execute(
    "INSERT INTO notas_fiscais (id, numero, data, valor) VALUES (?, ?, ?, ?)",
    [id, nf.numero, nf.data, nf.valor]
  );
  notifyChanged();
  return { id, ...nf };
}

export async function updateNotaFiscal(nf: NotaFiscal): Promise<NotaFiscal> {
  const database = await getDb();
  await database.execute(
    "UPDATE notas_fiscais SET numero = ?, data = ?, valor = ? WHERE id = ?",
    [nf.numero, nf.data, nf.valor, nf.id]
  );
  notifyChanged();
  return nf;
}

export async function deleteNotaFiscal(id: string): Promise<void> {
  const database = await getDb();
  await database.execute("DELETE FROM notas_fiscais WHERE id = ?", [id]);
  notifyChanged();
}
