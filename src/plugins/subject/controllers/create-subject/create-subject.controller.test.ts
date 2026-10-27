import { createApp } from '@/app'
import { createSubjectController } from './create-subject.controller'

describe('createSubjectController', () => {
  const body = {
    code: 'COMP101',
    name: 'Introduction to Computer Science',
    type: 'university',
    status: 'draft',
    institutionId: '11111111-1111-4111-8111-111111111111',
    owningFacultyId: '22222222-2222-4222-8222-222222222222',
  }

  const setup = (sub: string | undefined = 'auth0|test-user') => {
    const userId = '33333333-3333-4333-8333-333333333333'
    const retrieveCurrentActiveUser = vi.fn().mockResolvedValue({ id: userId })
    const createSubject = vi.fn().mockResolvedValue({ ...body, id: 'subject-id' })
    const request = {
      auth: { sub: sub as string | undefined },
      body,
      log: { error: vi.fn() },
      server: {
        services: {
          auth: vi.fn().mockReturnValue({ retrieveCurrentActiveUser }),
          subject: vi.fn().mockReturnValue({ createSubject }),
        },
      },
    }
    const reply = { status: vi.fn().mockReturnThis(), send: vi.fn().mockReturnThis() }
    const invoke = () =>
      createSubjectController(
        request as unknown as Parameters<typeof createSubjectController>[0],
        reply as unknown as Parameters<typeof createSubjectController>[1],
      )
    return { userId, retrieveCurrentActiveUser, createSubject, request, reply, invoke }
  }

  it('resolves the Auth0 subject to a database user UUID before creating a subject', async () => {
    const { userId, retrieveCurrentActiveUser, createSubject, reply, invoke } = setup()

    await invoke()

    expect(retrieveCurrentActiveUser).toHaveBeenCalledExactlyOnceWith('auth0|test-user')
    expect(createSubject).toHaveBeenCalledExactlyOnceWith({ body, createdBy: userId })
    expect(reply.status).toHaveBeenCalledWith(200)
    expect(reply.send).toHaveBeenCalledExactlyOnceWith({ message: 'Successfully created' })
  })

  it('serializes the success message through the registered route schema', async () => {
    const { userId, retrieveCurrentActiveUser, createSubject } = setup()
    const app = await createApp({
      logger: false,
      services: {
        auth: vi.fn().mockReturnValue({
          verifyAccessToken: vi.fn().mockResolvedValue({ sub: 'auth0|test-user' }),
          retrieveCurrentActiveUser,
        }) as never,
        subject: vi.fn().mockReturnValue({ createSubject }) as never,
      },
    })

    try {
      const response = await app.inject({
        method: 'POST',
        url: '/subject',
        headers: { cookie: 'access_token=valid-access-token' },
        payload: body,
      })

      expect(response.statusCode).toBe(200)
      expect(response.json()).toEqual({ message: 'Successfully created' })
      expect(createSubject).toHaveBeenCalledExactlyOnceWith({ body, createdBy: userId })
    } finally {
      await app.close()
    }
  })

  it('rejects an empty upstream response before sending success', async () => {
    const { createSubject, reply, invoke } = setup()
    createSubject.mockResolvedValue(undefined)

    await expect(invoke()).rejects.toMatchObject({ statusCode: 400, message: 'Failed to create subject' })

    expect(reply.send).not.toHaveBeenCalled()
  })

  it('does not create a subject if the user lookup fails', async () => {
    const { retrieveCurrentActiveUser, createSubject, invoke } = setup()
    const error = new Error('User not found')
    retrieveCurrentActiveUser.mockRejectedValue(error)

    await expect(invoke()).rejects.toBe(error)

    expect(createSubject).not.toHaveBeenCalled()
  })

  it('rejects a missing authenticated subject before looking up the user', async () => {
    const { request, retrieveCurrentActiveUser, createSubject, invoke } = setup()
    request.auth.sub = undefined

    await expect(invoke()).rejects.toMatchObject({ statusCode: 401 })

    expect(retrieveCurrentActiveUser).not.toHaveBeenCalled()
    expect(createSubject).not.toHaveBeenCalled()
  })
})
