// Datos del titular que aparecen en todas las páginas legales.
// RELLENAR ANTES DE PUBLICAR. Si es una sociedad, añade los datos registrales.
export const LEGAL = {
  brand: 'Tiqo',
  owner: 'Jhonathan Chaves',
  taxId: '54309776Z',
  address: 'Calle Río Miño, nº 9, [código postal] [ciudad]',
  email: 'developerjhony@gmail.com',
  registry: '', // p. ej. 'Inscrita en el Registro Mercantil de Granada, Tomo X, Folio Y, Hoja Z'
  website: process.env.NEXT_PUBLIC_APP_URL ?? 'https://tiqo.es',
  lastUpdated: '3 de octubre de 2026',
}

export const LEGAL_LINKS = [
  { href: '/legal/aviso-legal', label: 'Aviso legal' },
  { href: '/legal/privacidad', label: 'Privacidad' },
  { href: '/legal/cookies', label: 'Cookies' },
  { href: '/legal/terminos', label: 'Términos' },
]
