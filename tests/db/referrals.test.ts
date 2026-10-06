import { beforeAll, describe, expect, it } from 'vitest'
import { anon, as, createBusiness, createDb, createUser, rpc, user, type Db } from './harness'

let db: Db
beforeAll(async () => {
  db = await createDb()
})

const myCode = async (userId: string) =>
  (await rpc<{ get_my_referral_code: string | null }>(db, user(userId), 'get_my_referral_code'))[0].get_my_referral_code

const claim = async (userId: string, code: string) =>
  (await rpc<{ claim_referral: boolean }>(db, user(userId), 'claim_referral', { p_code: code }))[0].claim_referral

const trialDays = async (businessId: string) => {
  const r = await db.query<{ days: number }>(
    `SELECT EXTRACT(EPOCH FROM (current_period_end - NOW())) / 86400 AS days FROM subscriptions WHERE business_id = $1`, [businessId])
  return Math.round(Number(r.rows[0].days))
}

describe('programa de referidos', () => {
  it('cada dueño tiene un código fijo de 7 caracteres', async () => {
    const f = await createBusiness(db)
    const code = await myCode(f.ownerId)
    expect(code).toMatch(/^[a-z0-9]{7}$/)
    expect(await myCode(f.ownerId)).toBe(code)
  })

  it('quien no tiene negocio no tiene código', async () => {
    expect(await myCode(await createUser(db, 'Cliente'))).toBeNull()
  })

  it('la página de registro puede mostrar quién invita', async () => {
    const f = await createBusiness(db)
    const code = await myCode(f.ownerId)
    const [r] = await rpc<{ referral_inviter_name: string }>(db, anon, 'referral_inviter_name', { p_code: code!.toUpperCase() })
    expect(r.referral_inviter_name).toBe('Barbería Test')
  })

  it('el invitado consigue 30 días más de prueba (60 en total)', async () => {
    const inviter = await createBusiness(db)
    const invited = await createBusiness(db)
    expect(await trialDays(invited.businessId)).toBe(30)
    expect(await claim(invited.ownerId, (await myCode(inviter.ownerId))!)).toBe(true)
    expect(await trialDays(invited.businessId)).toBe(60)
  })

  it('no se puede usar dos veces', async () => {
    const inviter = await createBusiness(db)
    const invited = await createBusiness(db)
    const code = (await myCode(inviter.ownerId))!
    expect(await claim(invited.ownerId, code)).toBe(true)
    expect(await claim(invited.ownerId, code)).toBe(false)
    expect(await trialDays(invited.businessId)).toBe(60)
  })

  it('no puedes invitarte a ti mismo', async () => {
    const f = await createBusiness(db)
    expect(await claim(f.ownerId, (await myCode(f.ownerId))!)).toBe(false)
  })

  it('una cuenta que ya existía no puede usar un código', async () => {
    const inviter = await createBusiness(db)
    const old = await createBusiness(db)
    await db.query(`UPDATE businesses SET created_at = NOW() - INTERVAL '10 days' WHERE id = $1`, [old.businessId])
    expect(await claim(old.ownerId, (await myCode(inviter.ownerId))!)).toBe(false)
  })

  it('un código inventado no hace nada', async () => {
    const f = await createBusiness(db)
    expect(await claim(f.ownerId, 'zzzzzzz')).toBe(false)
    expect(await trialDays(f.businessId)).toBe(30)
  })

  it('quien invita ve a sus invitados; los demás no', async () => {
    const inviter = await createBusiness(db)
    const invited = await createBusiness(db)
    await claim(invited.ownerId, (await myCode(inviter.ownerId))!)
    const mine = await as(db, user(inviter.ownerId), async (tx) => (await tx.query('SELECT status FROM referrals')).rows)
    expect(mine).toEqual([{ status: 'signed_up' }])
    const theirs = await as(db, user(invited.ownerId), async (tx) => (await tx.query('SELECT * FROM referrals')).rows)
    expect(theirs).toEqual([])
  })
})
