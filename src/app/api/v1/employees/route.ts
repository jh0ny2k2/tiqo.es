import { authenticateApiRequest } from '@/lib/api-keys'

export async function GET(request: Request) {
  const auth = await authenticateApiRequest(request)
  if (auth instanceof Response) return auth

  const { data, error } = await auth.admin
    .from('employees')
    .select('id, name, bio, is_active, employee_services(service_id)')
    .eq('business_id', auth.businessId)
    .order('name')

  if (error) return auth.json({ error: error.message }, { status: 500 })

  return auth.json({
    data: (data ?? []).map(({ employee_services, ...e }) => ({
      ...e,
      service_ids: (employee_services as { service_id: string }[]).map((s) => s.service_id),
    })),
  })
}
