import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { auth } from '@/auth'

type Role = 'ADMIN' | 'STAFF'

/**
 * Garante uma sessão autenticada em Server Components.
 * Redireciona para /login quando não há sessão e para /admin quando o papel
 * exigido não confere. Deve ser chamado em toda página/ação server que lê ou
 * escreve dados — layouts não re-executam em navegação client-side.
 */
export async function requireSession(options?: { role?: Role }) {
  const session = await auth.api.getSession({ headers: await headers() })

  if (!session) redirect('/login')
  if (options?.role && session.user.role !== options.role) redirect('/admin')

  return session
}
