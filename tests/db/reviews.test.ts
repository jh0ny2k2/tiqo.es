import { beforeAll, describe, expect, it } from 'vitest'
import { anon, as, createBusiness, createDb, createUser, rpc, rpcError, service, user, type BusinessFixture, type Db } from './harness'

let db: Db
beforeAll(async () => {
  db = await createDb()
})

const daysAgo = (d: number, h = 0) => new Date(Date.now() - d * 86_400_000 - h * 3_600_000).toISOString()

let pastCount = 0

/** A finished appointment; each one a day earlier so they never overlap. */
async function pastApt(f: BusinessFixture, status = 'completed'): Promise<string> {
  const day = 1 + pastCount++
  const res = await db.query<{ id: string }>(
    `INSERT INTO appointments (business_id, employee_id, service_id, customer_id, start_time, end_time, price, status)
     VALUES ($1, $2, $3, $4, $5, $6, 1500, $7) RETURNING id`,
    [f.businessId, f.employeeId, f.serviceId, f.customerId, daysAgo(day, 1), daysAgo(day), status],
  )
  return res.rows[0].id
}

async function tokenFor(appointmentId: string): Promise<string> {
  const [row] = await rpc<{ get_or_create_review_token: string }>(db, service, 'get_or_create_review_token', { p_appointment_id: appointmentId })
  return row.get_or_create_review_token
}

describe('reseñas por enlace del email', () => {
  it('el cliente valora sin iniciar sesión y sale como "Laura G."', async () => {
    const f = await createBusiness(db)
    const token = await tokenFor(await pastApt(f))

    const [ctx] = await rpc<{ can_review: boolean; customer_name: string }>(db, anon, 'get_review_context', { p_token: token })
    expect(ctx.can_review).toBe(true)
    expect(ctx.customer_name).toBe('Laura')

    await rpc(db, anon, 'submit_review_by_token', { p_token: token, p_rating: 5, p_comment: '¡Genial!' })
    const r = await db.query<{ rating: number; author_name: string; comment: string }>(
      `SELECT rating, author_name, comment FROM reviews WHERE business_id = $1`, [f.businessId])
    expect(r.rows[0]).toEqual({ rating: 5, author_name: 'Laura G.', comment: '¡Genial!' })
  })

  it('el mismo enlace no sirve para valorar dos veces', async () => {
    const f = await createBusiness(db)
    const token = await tokenFor(await pastApt(f))
    await rpc(db, anon, 'submit_review_by_token', { p_token: token, p_rating: 4 })
    expect(await rpcError(db, anon, 'submit_review_by_token', { p_token: token, p_rating: 1 })).toContain('ALREADY_REVIEWED')
  })

  it('pedir el enlace dos veces devuelve el mismo token', async () => {
    const f = await createBusiness(db)
    const id = await pastApt(f)
    expect(await tokenFor(id)).toBe(await tokenFor(id))
  })

  it('no se puede valorar una cita cancelada', async () => {
    const f = await createBusiness(db)
    const token = await tokenFor(await pastApt(f, 'cancelled'))
    expect(await rpcError(db, anon, 'submit_review_by_token', { p_token: token, p_rating: 1 })).toContain('INVALID')
  })

  it('las estrellas tienen que ser de 1 a 5', async () => {
    const f = await createBusiness(db)
    const token = await tokenFor(await pastApt(f))
    expect(await rpcError(db, anon, 'submit_review_by_token', { p_token: token, p_rating: 6 })).toContain('INVALID')
  })

  it('un token inventado no sirve', async () => {
    const msg = await rpcError(db, anon, 'submit_review_by_token', { p_token: '00000000-0000-4000-8000-000000000000', p_rating: 5 })
    expect(msg).toContain('NOT_FOUND')
  })
})

describe('seguridad de las reseñas', () => {
  it('ni visitantes ni clientes pueden generar enlaces de reseña', async () => {
    const f = await createBusiness(db)
    const id = await pastApt(f)
    expect(await rpcError(db, anon, 'get_or_create_review_token', { p_appointment_id: id })).toContain('permission denied')
    expect(await rpcError(db, user(f.customerUserId), 'get_or_create_review_token', { p_appointment_id: id })).toContain('permission denied')
  })

  it('el negocio no puede leer los tokens (no puede escribir reseñas falsas)', async () => {
    const f = await createBusiness(db)
    await tokenFor(await pastApt(f))
    const rows = await as(db, user(f.ownerId), async (tx) => (await tx.query('SELECT * FROM review_tokens')).rows)
    expect(rows).toEqual([])
  })

  it('nadie puede insertar reseñas directamente en la tabla', async () => {
    const f = await createBusiness(db)
    const id = await pastApt(f)
    await expect(as(db, user(f.customerUserId), (tx) => tx.query(
      `INSERT INTO reviews (business_id, appointment_id, customer_id, rating) VALUES ($1, $2, $3, 5)`,
      [f.businessId, id, f.customerId],
    ))).rejects.toThrow(/row-level security|permission denied/)
  })

  it('el cliente con cuenta valora desde "Mis citas", pero solo sus citas', async () => {
    const f = await createBusiness(db)
    const id = await pastApt(f)
    const stranger = await createUser(db, 'Extraño')
    expect(await rpcError(db, user(stranger), 'submit_my_review', { p_appointment_id: id, p_rating: 1 })).toContain('NOT_FOUND')
    await rpc(db, user(f.customerUserId), 'submit_my_review', { p_appointment_id: id, p_rating: 4 })
  })

  it('el dueño puede ocultar una reseña, pero no cambiar las estrellas', async () => {
    const f = await createBusiness(db)
    await rpc(db, anon, 'submit_review_by_token', { p_token: await tokenFor(await pastApt(f)), p_rating: 1 })

    await as(db, user(f.ownerId), (tx) => tx.query(`UPDATE reviews SET is_public = false WHERE business_id = $1`, [f.businessId]))
    const hidden = await db.query<{ is_public: boolean }>(`SELECT is_public FROM reviews WHERE business_id = $1`, [f.businessId])
    expect(hidden.rows[0].is_public).toBe(false)

    await expect(as(db, user(f.ownerId), (tx) => tx.query(`UPDATE reviews SET rating = 5 WHERE business_id = $1`, [f.businessId])))
      .rejects.toThrow(/permission denied/)
  })

  it('un dueño no puede ocultar reseñas de otro negocio', async () => {
    const f = await createBusiness(db)
    const other = await createBusiness(db)
    await rpc(db, anon, 'submit_review_by_token', { p_token: await tokenFor(await pastApt(f)), p_rating: 5 })
    await as(db, user(other.ownerId), (tx) => tx.query(`UPDATE reviews SET is_public = false WHERE business_id = $1`, [f.businessId]))
    const r = await db.query<{ is_public: boolean }>(`SELECT is_public FROM reviews WHERE business_id = $1`, [f.businessId])
    expect(r.rows[0].is_public).toBe(true)
  })

  it('la media pública cuenta todas las reseñas visibles (no solo las últimas)', async () => {
    const f = await createBusiness(db)
    for (const rating of [5, 4, 5, 3, 5, 4, 5, 2]) {
      await rpc(db, anon, 'submit_review_by_token', { p_token: await tokenFor(await pastApt(f)), p_rating: rating })
    }
    await db.query(`UPDATE reviews SET is_public = false WHERE business_id = $1 AND rating = 2`, [f.businessId])
    const [r] = await rpc<{ avg_rating: string; review_count: number }>(db, anon, 'business_rating', { bid: f.businessId })
    expect(r.review_count).toBe(7)
    expect(Number(r.avg_rating)).toBe(4.4)
  })
})

describe('privacidad de las ausencias', () => {
  it('un visitante no ve los motivos de las ausencias', async () => {
    const f = await createBusiness(db)
    await db.query(`INSERT INTO blocked_times (business_id, start_time, end_time, reason) VALUES ($1, NOW(), NOW() + INTERVAL '1 day', 'Médico')`, [f.businessId])
    const rows = await as(db, anon, async (tx) => (await tx.query(`SELECT reason FROM blocked_times WHERE business_id = $1`, [f.businessId])).rows)
    expect(rows).toEqual([])
  })
})
