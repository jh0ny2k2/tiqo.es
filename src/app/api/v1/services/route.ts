import { authenticateApiRequest } from '@/lib/api-keys'

export async function GET(request: Request) {
  const auth = await authenticateApiRequest(request)
  if (auth instanceof Response) return auth

  const { data, error } = await auth.admin
    .from('services')
    .select('id, name, description, price, duration_minutes, is_active')
    .eq('business_id', auth.businessId)
    .order('name')

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ data })
}
