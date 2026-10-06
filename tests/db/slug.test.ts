import { beforeAll, describe, expect, it } from 'vitest'
import { createBusiness, createDb, type Db } from './harness'

let db: Db
beforeAll(async () => {
  db = await createDb()
})

describe('slug del negocio (la dirección /negocio/…)', () => {
  it('se guarda siempre limpio, aunque se edite a mano', async () => {
    const f = await createBusiness(db)
    await db.query(`UPDATE businesses SET slug = 'Barbería Olympus  ', name = 'Barbería Olympus  ' WHERE id = $1`, [f.businessId])
    const r = await db.query<{ slug: string; name: string }>(`SELECT slug, name FROM businesses WHERE id = $1`, [f.businessId])
    expect(r.rows[0]).toEqual({ slug: 'barberia-olympus', name: 'Barbería Olympus' })
  })

  it('quita símbolos y guiones repetidos', async () => {
    const f = await createBusiness(db)
    await db.query(`UPDATE businesses SET slug = '--El Niño & Co.!!' WHERE id = $1`, [f.businessId])
    const r = await db.query<{ slug: string }>(`SELECT slug FROM businesses WHERE id = $1`, [f.businessId])
    expect(r.rows[0].slug).toBe('el-nino-co')
  })
})
