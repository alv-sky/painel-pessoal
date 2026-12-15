import type { DatabaseSync } from 'node:sqlite'
import { seedDefaultCategories } from '../categories/defaults'
import { fail } from '../core/errors'

interface Migration {
  version: number
  up: (db: DatabaseSync) => void
}

/** Each migration runs once, in its own transaction, and sets PRAGMA user_version to its number. Never edit a shipped one: add a new one. */
const MIGRATIONS: Migration[] = [
  {
    version: 1,
    up: (db) => {
      db.exec(`
        CREATE TABLE categories (
          id INTEGER PRIMARY KEY,
          kind TEXT NOT NULL CHECK (kind IN ('lucro', 'despesa', 'fixa')),
          name TEXT NOT NULL,
          name_key TEXT NOT NULL
        );
        CREATE UNIQUE INDEX categories_kind_name ON categories (kind, name_key);

        CREATE TABLE sites (
          id INTEGER PRIMARY KEY,
          name TEXT NOT NULL,
          source_type TEXT NOT NULL CHECK (source_type IN ('url', 'file')),
          source TEXT NOT NULL DEFAULT '',
          client_name TEXT NOT NULL DEFAULT '',
          whatsapp TEXT NOT NULL DEFAULT '',
          price_cents INTEGER CHECK (price_cents IS NULL OR price_cents > 0),
          delivery_date TEXT,
          notes TEXT NOT NULL DEFAULT '',
          progress TEXT NOT NULL DEFAULT 'em_desenvolvimento' CHECK (progress IN ('em_desenvolvimento', 'concluido')),
          completed_at TEXT,
          contact_status TEXT CHECK (contact_status IS NULL OR contact_status IN ('mensagem enviada', 'proposta negada', 'proposta aceita')),
          contact_status_at TEXT,
          preview_state TEXT NOT NULL DEFAULT 'none' CHECK (preview_state IN ('none', 'capturing', 'ok', 'failed')),
          preview_file TEXT,
          preview_kind TEXT CHECK (preview_kind IS NULL OR preview_kind IN ('captura', 'upload')),
          preview_error TEXT,
          preview_at TEXT,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE status_events (
          id INTEGER PRIMARY KEY,
          site_id INTEGER NOT NULL REFERENCES sites (id) ON DELETE CASCADE,
          status TEXT CHECK (status IS NULL OR status IN ('mensagem enviada', 'proposta negada', 'proposta aceita')),
          at TEXT NOT NULL
        );
        CREATE INDEX status_events_site ON status_events (site_id, at);

        CREATE TABLE entries (
          id INTEGER PRIMARY KEY,
          kind TEXT NOT NULL CHECK (kind IN ('lucro', 'despesa')),
          description TEXT NOT NULL,
          amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
          date TEXT NOT NULL,
          category_id INTEGER REFERENCES categories (id) ON DELETE SET NULL,
          site_id INTEGER REFERENCES sites (id) ON DELETE SET NULL,
          notes TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL
        );
        CREATE INDEX entries_kind_date ON entries (kind, date);
        CREATE INDEX entries_category ON entries (category_id);
        CREATE INDEX entries_site ON entries (site_id);

        CREATE TABLE fixed_expenses (
          id INTEGER PRIMARY KEY,
          name TEXT NOT NULL,
          due_day INTEGER NOT NULL CHECK (due_day BETWEEN 1 AND 31),
          category_id INTEGER REFERENCES categories (id) ON DELETE SET NULL,
          start_month TEXT NOT NULL,
          end_month TEXT CHECK (end_month IS NULL OR end_month >= start_month),
          notes TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL
        );
        CREATE INDEX fixed_category ON fixed_expenses (category_id);

        CREATE TABLE fixed_amounts (
          fixed_id INTEGER NOT NULL REFERENCES fixed_expenses (id) ON DELETE CASCADE,
          from_month TEXT NOT NULL,
          amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
          PRIMARY KEY (fixed_id, from_month)
        );

        CREATE TABLE fixed_payments (
          fixed_id INTEGER NOT NULL REFERENCES fixed_expenses (id) ON DELETE CASCADE,
          month TEXT NOT NULL,
          paid_at TEXT NOT NULL,
          PRIMARY KEY (fixed_id, month)
        );

        CREATE TABLE settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );
      `)
      seedDefaultCategories(db)
    },
  },
  {
    // Forma de pagamento das despesas (Pix ou cartão de crédito). NULL = não informado.
    version: 2,
    up: (db) => {
      db.exec(`ALTER TABLE entries ADD COLUMN payment_method TEXT CHECK (payment_method IS NULL OR payment_method IN ('pix', 'cartao'))`)
    },
  },
  {
    // Economias: dinheiro guardado (poupança, reserva, caixinha...). Uma linha por lugar onde o dinheiro está.
    version: 3,
    up: (db) => {
      db.exec(`
        CREATE TABLE savings (
          id           INTEGER PRIMARY KEY AUTOINCREMENT,
          name         TEXT    NOT NULL,
          amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
          notes        TEXT    NOT NULL DEFAULT '',
          created_at   TEXT    NOT NULL,
          updated_at   TEXT    NOT NULL
        )
      `)
    },
  },
  {
    // Economias podem ficar zeradas depois de uma retirada total: o valor passa a aceitar 0.
    version: 4,
    up: (db) => {
      db.exec(`
        CREATE TABLE savings_new (
          id           INTEGER PRIMARY KEY AUTOINCREMENT,
          name         TEXT    NOT NULL,
          amount_cents INTEGER NOT NULL CHECK (amount_cents >= 0),
          notes        TEXT    NOT NULL DEFAULT '',
          created_at   TEXT    NOT NULL,
          updated_at   TEXT    NOT NULL
        );
        INSERT INTO savings_new (id, name, amount_cents, notes, created_at, updated_at)
          SELECT id, name, amount_cents, notes, created_at, updated_at FROM savings;
        DROP TABLE savings;
        ALTER TABLE savings_new RENAME TO savings;
      `)
    },
  },
  {
    // Pasta do projeto do site (nome da pasta dentro de %USERPROFILE%\sites\projetos). Usada ao excluir o site. '' = não informada.
    version: 5,
    up: (db) => {
      db.exec(`ALTER TABLE sites ADD COLUMN project_folder TEXT NOT NULL DEFAULT ''`)
    },
  },
  {
    // Despesas parceladas: cada parcela é um lançamento; o grupo é o id da 1ª parcela. NULL = à vista.
    version: 6,
    up: (db) => {
      db.exec(`
        ALTER TABLE entries ADD COLUMN installment_group  INTEGER;
        ALTER TABLE entries ADD COLUMN installment_number INTEGER;
        ALTER TABLE entries ADD COLUMN installment_count  INTEGER;
        CREATE INDEX entries_installment_group ON entries (installment_group);
      `)
    },
  },
]

export const SCHEMA_VERSION = MIGRATIONS[MIGRATIONS.length - 1]!.version

/** Tables a valid database (and a backup) must have. */
export const EXPECTED_TABLES = ['categories', 'sites', 'status_events', 'entries', 'fixed_expenses', 'fixed_amounts', 'fixed_payments', 'settings', 'savings']

export function schemaVersionOf(db: DatabaseSync): number {
  const row = db.prepare('PRAGMA user_version').get() as { user_version: number }
  return Number(row.user_version)
}

export function migrate(db: DatabaseSync): void {
  const current = schemaVersionOf(db)
  if (current > SCHEMA_VERSION) fail('Estes dados foram criados por uma versão mais nova do Painel Pessoal. Atualize o aplicativo.')
  for (const m of MIGRATIONS) {
    if (m.version <= current) continue
    db.exec('BEGIN IMMEDIATE')
    try {
      m.up(db)
      db.exec(`PRAGMA user_version = ${m.version}`)
      db.exec('COMMIT')
    } catch (err) {
      db.exec('ROLLBACK')
      throw err
    }
  }
}
