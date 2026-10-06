import { beforeAll, describe, expect, it } from 'vitest'
import { as, createBusiness, createDb, createUser, madrid, nextWeekday, user, type BusinessFixture, type Db } from './harness'

let db: Db
beforeAll(async () => {
  db = await createDb()
})

/** A business with two professionals; the first one has app access (staff). */
async function withStaff(): Promise<BusinessFixture & { staffUserId: string; otherEmployeeId: string }> {
  const f = await createBusiness(db)
  await db.query(`UPDATE subscriptions SET plan = 'pro', status = 'active' WHERE business_id = $1`, [f.businessId])
  const staffUserId = await createUser(db, 'Barbero')
  await db.query(`UPDATE employees SET user_id = $1 WHERE id = $2`, [staffUserId, f.employeeId])
  await db.query(`INSERT INTO business_members (business_id, user_id, role) VALUES ($1, $2, 'employee')`, [f.businessId, staffUserId])
  const other = await db.query<{ id: string }>(`INSERT INTO employees (business_id, name) VALUES ($1, 'Otro') RETURNING id`, [f.businessId])
  return { ...f, staffUserId, otherEmployeeId: other.rows[0].id }
}

/** INSERT for a 14:00–15:00 "Comida" block next Tuesday. */
function block(businessId: string, employeeId: string | null) {
  const day = nextWeekday(2)
  return {
    sql: `INSERT INTO blocked_times (business_id, employee_id, start_time, end_time, reason) VALUES ($1, $2, $3, $4, 'Comida') RETURNING id`,
    params: [businessId, employeeId, madrid(day, '14:00'), madrid(day, '15:00')],
  }
}

describe('bloqueo rápido desde el calendario', () => {
  it('un barbero puede bloquear su propia agenda y quitar el bloqueo', async () => {
    const f = await withStaff()
    const q = block(f.businessId, f.employeeId)
    const id = await as(db, user(f.staffUserId), async (tx) => (await tx.query<{ id: string }>(q.sql, q.params)).rows[0].id)
    expect(id).toBeTruthy()
    await as(db, user(f.staffUserId), (tx) => tx.query(`DELETE FROM blocked_times WHERE id = $1`, [id]))
    const left = await db.query(`SELECT 1 FROM blocked_times WHERE id = $1`, [id])
    expect(left.rows).toHaveLength(0)
  })

  it('no puede bloquear la agenda de otro barbero', async () => {
    const f = await withStaff()
    const q = block(f.businessId, f.otherEmployeeId)
    await expect(as(db, user(f.staffUserId), (tx) => tx.query(q.sql, q.params))).rejects.toThrow(/row-level security/)
  })

  it('no puede cerrar el negocio entero', async () => {
    const f = await withStaff()
    const q = block(f.businessId, null)
    await expect(as(db, user(f.staffUserId), (tx) => tx.query(q.sql, q.params))).rejects.toThrow(/row-level security/)
  })

  it('no puede quitar bloqueos de otros', async () => {
    const f = await withStaff()
    const q = block(f.businessId, f.otherEmployeeId)
    const id = (await db.query<{ id: string }>(q.sql, q.params)).rows[0].id
    await as(db, user(f.staffUserId), (tx) => tx.query(`DELETE FROM blocked_times WHERE id = $1`, [id]))
    expect((await db.query(`SELECT 1 FROM blocked_times WHERE id = $1`, [id])).rows).toHaveLength(1)
  })

  it('el dueño puede bloquear a cualquiera y el negocio entero', async () => {
    const f = await withStaff()
    for (const emp of [f.otherEmployeeId, null]) {
      const q = block(f.businessId, emp)
      await as(db, user(f.ownerId), (tx) => tx.query(q.sql, q.params))
    }
  })
})
