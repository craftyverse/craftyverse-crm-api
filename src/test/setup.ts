import type { CreateApp, TestApp } from '@/test/types'

let createTestApp: CreateApp

declare global {
  var app: TestApp
}

beforeAll(async () => {
  const appModule = await import('@/app')
  createTestApp = appModule.createApp
})

beforeEach(async () => {
  globalThis.app = await createTestApp({
    logger: false,
  })
})

afterEach(async () => {
  await globalThis.app?.close()
})
