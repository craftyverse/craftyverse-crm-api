import { defineConfig } from '@/config/env.definition'

describe('defineConfig', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('defaults the server port to 3020', () => {
    vi.stubEnv('PORT', undefined)

    expect(defineConfig('local').general.port).toBe(3020)
  })
})
