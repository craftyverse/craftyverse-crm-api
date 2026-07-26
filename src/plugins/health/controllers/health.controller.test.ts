describe('GET /health', () => {
  it('responds with ok true', async () => {
    const response = await globalThis.app.inject({
      method: 'GET',
      url: '/health',
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ ok: true })
  })
})
