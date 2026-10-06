import { beforeAll, describe, expect, it } from 'vitest'
import { createBusiness, createDb, createUser, rpc, rpcError, user, type BusinessFixture, type Db } from './harness'

let db: Db
beforeAll(async () => {
  db = await createDb()
})

interface Card { enabled: boolean; visits: number; needed: number; reward: string; rewards_available: number }

let day = 0
/** A visit some days ago (each one a day apart so they never overlap). */
async function visit(f: BusinessFixture, status = 'completed') {
  day++
  const start = new Date(Date.now() - day * 86_400_000).toISOString()
  const end = new Date(Date.now() - day * 86_400_000 + 30 * 60_000).toISOString()
  await db.query(
    `INSERT INTO appointments (business_id, employee_id, service_id, customer_id, start_time, end_time, price, status)
     VALUES ($1, $2, $3, $4, $5, $6, 1500, $7)`,
    [f.businessId, f.employeeId, f.serviceId, f.customerId, start, end, status],
  )
}

async function program(f: BusinessFixture, visits = 3) {
  await db.query(`UPDATE businesses SET loyalty_enabled = true, loyalty_visits = $2, loyalty_reward = 'Corte gratis' WHERE id = $1`, [f.businessId, visits])
}

const card = async (f: BusinessFixture, as = f.customerUserId) =>
  (await rpc<Card>(db, user(as), 'customer_loyalty', { p_customer_id: f.customerId }))[0]

describe('programa de puntos', () => {
  it('cuenta las visitas que han ocurrido (no canceladas ni "no vino")', async () => {
    const f = await createBusiness(db)
    await program(f, 10)
    await visit(f)
    await visit(f, 'confirmed')
    await visit(f, 'cancelled')
    await visit(f, 'no_show')
    expect(await card(f)).toMatchObject({ enabled: true, visits: 2, needed: 10, rewards_available: 0 })
  })

  it('al llegar a las visitas necesarias, tiene el premio', async () => {
    const f = await createBusiness(db)
    await program(f, 3)
    for (let i = 0; i < 4; i++) await visit(f)
    expect(await card(f)).toMatchObject({ visits: 1, rewards_available: 1, reward: 'Corte gratis' })
  })

  it('al canjearlo empieza una tarjeta nueva', async () => {
    const f = await createBusiness(db)
    await program(f, 3)
    for (let i = 0; i < 3; i++) await visit(f)
    await rpc(db, user(f.ownerId), 'redeem_loyalty_reward', { p_customer_id: f.customerId })
    expect(await card(f)).toMatchObject({ visits: 0, rewards_available: 0 })
  })

  it('no se puede canjear un premio que no tiene', async () => {
    const f = await createBusiness(db)
    await program(f, 3)
    await visit(f)
    expect(await rpcError(db, user(f.ownerId), 'redeem_loyalty_reward', { p_customer_id: f.customerId })).toContain('NO_REWARD')
  })

  it('el cliente no puede canjearse el premio a sí mismo', async () => {
    const f = await createBusiness(db)
    await program(f, 3)
    for (let i = 0; i < 3; i++) await visit(f)
    expect(await rpcError(db, user(f.customerUserId), 'redeem_loyalty_reward', { p_customer_id: f.customerId })).toContain('FORBIDDEN')
  })

  it('nadie más puede ver la tarjeta de un cliente', async () => {
    const f = await createBusiness(db)
    await program(f)
    const stranger = await createUser(db, 'Extraño')
    expect(await rpcError(db, user(stranger), 'customer_loyalty', { p_customer_id: f.customerId })).toContain('FORBIDDEN')
  })

  it('el cliente ve sus tarjetas en "Mis citas"', async () => {
    const f = await createBusiness(db)
    await program(f, 5)
    await visit(f)
    await visit(f)
    const cards = await rpc<{ business_name: string; visits: number; needed: number }>(db, user(f.customerUserId), 'my_loyalty_cards')
    expect(cards).toEqual([expect.objectContaining({ business_name: 'Barbería Test', visits: 2, needed: 5 })])
  })
})
