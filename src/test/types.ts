import type { createApp } from '@/app'

export type CreateApp = typeof createApp
export type TestApp = Awaited<ReturnType<CreateApp>>
