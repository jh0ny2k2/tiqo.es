import type { Metadata } from 'next'
import { requireAdmin, loadAdminOverview } from '@/lib/admin'
import { AdminView } from './admin-view'

export const metadata: Metadata = {
  title: 'Admin',
  robots: { index: false, follow: false },
}

interface Props {
  searchParams: Promise<{ q?: string; filtro?: string }>
}

export default async function AdminPage({ searchParams }: Props) {
  // requireAdmin() is the access check: everyone else gets a 404.
  const user = await requireAdmin()
  const { q = '', filtro = 'todos' } = await searchParams
  return <AdminView o={await loadAdminOverview()} email={user.email} q={q} filtro={filtro} />
}
