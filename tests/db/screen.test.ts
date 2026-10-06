import { beforeAll, describe, expect, it } from 'vitest'
import { anon, as, createBusiness, createDb, user, type Db } from './harness'

let db: Db
beforeAll(async () => {
  db = await createDb()
})

describe('enlace de la pantalla del local', () => {
  it('nadie lo puede leer por la API: ni visitantes ni el propio dueño', async () => {
    const f = await createBusiness(db)
    await db.query(`INSERT INTO screen_tokens (business_id) VALUES ($1)`, [f.businessId])
    for (const session of [anon, user(f.ownerId), user(f.customerUserId)]) {
      const rows = await as(db, session, async (tx) => (await tx.query('SELECT * FROM screen_tokens')).rows)
      expect(rows).toEqual([])
    }
  })

  it('nadie lo puede crear ni cambiar por la API', async () => {
    const f = await createBusiness(db)
    await expect(as(db, user(f.ownerId), (tx) => tx.query(`INSERT INTO screen_tokens (business_id) VALUES ($1)`, [f.businessId])))
      .rejects.toThrow(/row-level security/)
  })
})
