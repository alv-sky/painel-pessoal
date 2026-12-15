import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { migrate, SCHEMA_VERSION } from '../../src/main/db/migrations'

describe('migração 4 (economias aceitam zero)', () => {
  it('mantém as economias gravadas na versão 3 e passa a aceitar 0', () => {
    const db = new DatabaseSync(':memory:')
    // Sobe até a versão 3 aplicando a migração e parando ali.
    db.exec('PRAGMA user_version = 0')
    const real = SCHEMA_VERSION
    expect(real).toBeGreaterThanOrEqual(4)
    migrate(db)
    db.exec(`DROP INDEX entries_installment_group;
      ALTER TABLE entries DROP COLUMN installment_group;
      ALTER TABLE entries DROP COLUMN installment_number;
      ALTER TABLE entries DROP COLUMN installment_count;
      ALTER TABLE sites DROP COLUMN project_folder;
      DROP TABLE savings;
      CREATE TABLE savings (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
        notes TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
      INSERT INTO savings (name, amount_cents, notes, created_at, updated_at) VALUES ('Poupança', 12345, 'x', 'a', 'b');
      PRAGMA user_version = 3`)
    migrate(db)
    expect(db.prepare('PRAGMA user_version').get()).toMatchObject({ user_version: real })
    expect(db.prepare('SELECT name, amount_cents, notes FROM savings').all()).toEqual([{ name: 'Poupança', amount_cents: 12345, notes: 'x' }])
    expect(() => db.exec("UPDATE savings SET amount_cents = 0")).not.toThrow()
    expect(() => db.exec("UPDATE savings SET amount_cents = -1")).toThrow()
    db.close()
  })
})

describe('migração 6 (despesas parceladas)', () => {
  it('mantém os lançamentos da versão 5 como à vista', () => {
    const db = new DatabaseSync(':memory:')
    migrate(db)
    db.exec(`DROP INDEX entries_installment_group;
      ALTER TABLE entries DROP COLUMN installment_group;
      ALTER TABLE entries DROP COLUMN installment_number;
      ALTER TABLE entries DROP COLUMN installment_count;
      INSERT INTO entries (kind, description, amount_cents, date, notes, created_at) VALUES ('despesa', 'Hospedagem', 5000, '2026-12-01', '', 'a');
      PRAGMA user_version = 5`)
    migrate(db)
    expect(db.prepare('SELECT description, installment_group, installment_number, installment_count FROM entries').all())
      .toEqual([{ description: 'Hospedagem', installment_group: null, installment_number: null, installment_count: null }])
    db.close()
  })
})
