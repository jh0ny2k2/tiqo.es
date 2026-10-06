'use server'

import { revalidatePath } from 'next/cache'
import { requireOwner } from '@/lib/business'
import { disableScreen, rotateScreenToken } from '@/lib/screen'

/** Creates the screen link, or replaces it (the previous link stops working). */
export async function enableOrRotateScreen(): Promise<void> {
  const { businessId } = await requireOwner()
  await rotateScreenToken(businessId)
  revalidatePath('/dashboard/pantalla')
}

export async function turnOffScreen(): Promise<void> {
  const { businessId } = await requireOwner()
  await disableScreen(businessId)
  revalidatePath('/dashboard/pantalla')
}
