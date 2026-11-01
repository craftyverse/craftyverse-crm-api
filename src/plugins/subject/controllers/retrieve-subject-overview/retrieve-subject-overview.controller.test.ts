import { createApp } from '@/app'
import { HttpClientError } from '@/lib/http/client/http-client'
import { onTestFinished } from 'vitest'
import { retrieveSubjectOveerviewController } from './retrieve-subject-overview.controller'

const subjectId = 'subject-id'
const url = `/subject/${subjectId}/overview`
const headers = { cookie: 'access_token=valid-access-token' }

const setup = async () => {
  const retrieveSubject = vi.fn()
  const verifyAccessToken = vi.fn().mockResolvedValue({ sub: 'auth0|test-user' })
  const subject = vi.fn().mockReturnValue({ retrieveSubject })
  const server = await createApp({
    logger: false,
    services: {
      auth: vi.fn().mockReturnValue({ verifyAccessToken }) as never,
      subject: subject as never,
    },
  })
  onTestFinished(() => server.close())
  await server.ready()
  return { server, retrieveSubject, verifyAccessToken, subject }
}

const coreResponse = {
  subject: {
    id: subjectId,
    name: 'Computing',
    code: 'COMP101',
    status: 'active',
    description: 'Introduction to computing',
    createdBy: { otpHash: 'private' },
  },
  recentOfferings: [
    {
      id: 'offering-id',
      deliveryMode: 'hybrid',
      status: 'active',
      academicPeriod: { id: 'period-id', name: 'Semester 1', startsOn: '2026-02-01', endsOn: '2026-06-01' },
      staff: [{ firstName: 'Ada', lastName: 'Lovelace', role: 'teacher', otpHash: 'private' }],
      enrolledStudentCount: 0,
    },
  ],
  sharedResources: [
    {
      id: 'resource-id',
      resourceType: 'lecture',
      title: 'Lecture notes',
      originalFilename: 'lecture.pdf',
      visibility: 'private',
      storageKey: 'private-storage-key',
      TimestampSchema: { createdAt: '2026-10-01T00:00:00.000Z', updatedAt: '2026-10-02T00:00:00.000Z' },
    },
  ],
}

describe('retrieveSubjectOveerviewController', () => {
  it('awaits the subject response and serializes the public overview without internal fields', async () => {
    const { server, retrieveSubject, subject } = await setup()
    const original = structuredClone(coreResponse)
    retrieveSubject.mockResolvedValue(coreResponse)

    const response = await server.inject({ url, headers })

    expect(response.statusCode).toBe(200)
    expect(retrieveSubject).toHaveBeenCalledExactlyOnceWith({ subjectId })
    expect(subject).toHaveBeenCalledOnce()
    expect(response.json()).toEqual({
      subjectInformation: {
        name: 'Computing',
        code: 'COMP101',
        status: 'active',
        description: 'Introduction to computing',
      },
      subjectOfferings: [
        {
          deliveryMode: 'hybrid',
          status: 'active',
          academicPeriod: { name: 'Semester 1', startsOn: '2026-02-01', endsOn: '2026-06-01' },
          teachingStaff: [{ name: 'Ada Lovelace', type: 'teacher' }],
          enrolledStudentCount: 0,
        },
      ],
      sharedResources: [
        {
          type: 'lecture',
          documentName: 'lecture.pdf',
          visibility: 'private',
          createdAt: '2026-10-01T00:00:00.000Z',
          updatedAt: '2026-10-02T00:00:00.000Z',
        },
      ],
    })
    expect(coreResponse).toEqual(original)
  })

  it.each([undefined, null, ''])(
    'handles a subject description of %j with unloaded relationships',
    async (description) => {
      const { server, retrieveSubject } = await setup()
      retrieveSubject.mockResolvedValue({ subject: { ...coreResponse.subject, description } })

      const response = await server.inject({ url, headers })

      expect(response.statusCode).toBe(200)
      expect(response.json()).toEqual({
        subjectInformation: {
          name: 'Computing',
          code: 'COMP101',
          status: 'active',
          ...(description != null ? { description } : {}),
        },
      })
    },
  )

  it('preserves empty offering and shared resource lists', async () => {
    const { server, retrieveSubject } = await setup()
    retrieveSubject.mockResolvedValue({ ...coreResponse, recentOfferings: [], sharedResources: [] })

    const response = await server.inject({ url, headers })

    expect(response.statusCode).toBe(200)
    expect(response.json().subjectOfferings).toEqual([])
    expect(response.json().sharedResources).toEqual([])
  })

  it.each(['draft', 'scheduled', 'active', 'completed', 'archived'])(
    'serializes offering status %s without inventing unloaded relationship values',
    async (status) => {
      const { server, retrieveSubject } = await setup()
      retrieveSubject.mockResolvedValue({
        subject: coreResponse.subject,
        recentOfferings: [{ deliveryMode: 'online', status }],
      })

      const response = await server.inject({ url, headers })

      expect(response.statusCode).toBe(200)
      expect(response.json().subjectOfferings).toEqual([{ deliveryMode: 'online', status }])
    },
  )

  it.each(['startsOn', 'endsOn'])('omits the academic period when %s is null', async (date) => {
    const { server, retrieveSubject } = await setup()
    const offering = coreResponse.recentOfferings[0]!
    retrieveSubject.mockResolvedValue({
      subject: coreResponse.subject,
      recentOfferings: [{ ...offering, academicPeriod: { ...offering.academicPeriod, [date]: null } }],
    })

    const response = await server.inject({ url, headers })

    expect(response.statusCode).toBe(200)
    expect(response.json().subjectOfferings[0]).not.toHaveProperty('academicPeriod')
    expect(response.json().subjectOfferings[0].teachingStaff).toEqual([{ name: 'Ada Lovelace', type: 'teacher' }])
  })

  it('falls back to the resource title and creation time when filename and update time are missing', async () => {
    const { server, retrieveSubject } = await setup()
    const resource = coreResponse.sharedResources[0]!
    retrieveSubject.mockResolvedValue({
      subject: coreResponse.subject,
      sharedResources: [
        { ...resource, originalFilename: null, TimestampSchema: { createdAt: resource.TimestampSchema.createdAt } },
      ],
    })

    const response = await server.inject({ url, headers })

    expect(response.statusCode).toBe(200)
    expect(response.json().sharedResources[0]).toEqual({
      type: 'lecture',
      documentName: 'Lecture notes',
      visibility: 'private',
      createdAt: resource.TimestampSchema.createdAt,
      updatedAt: resource.TimestampSchema.createdAt,
    })
  })

  it('rejects unauthenticated requests before resolving the subject service', async () => {
    const { server, retrieveSubject, subject } = await setup()

    const response = await server.inject(url)

    expect(response.statusCode).toBe(401)
    expect(response.json()).toEqual({ code: 'UNAUTHORIZED', message: 'Authentication required' })
    expect(subject).not.toHaveBeenCalled()
    expect(retrieveSubject).not.toHaveBeenCalled()
  })

  it('rejects invalid access tokens before resolving the subject service', async () => {
    const { server, retrieveSubject, verifyAccessToken, subject } = await setup()
    verifyAccessToken.mockRejectedValue(new Error('Expired token'))

    const response = await server.inject({ url, headers })

    expect(response.statusCode).toBe(401)
    expect(subject).not.toHaveBeenCalled()
    expect(retrieveSubject).not.toHaveBeenCalled()
  })

  it.each([{}, { subjectId: '' }])('rejects missing subject IDs in %j before resolving the service', async (params) => {
    const subject = vi.fn()
    const request = { params, log: { error: vi.fn() }, server: { services: { subject } } }

    await expect(retrieveSubjectOveerviewController(request as never, {} as never)).rejects.toMatchObject({
      statusCode: 502,
      message: 'could not find requested subject',
    })
    expect(request.log.error).toHaveBeenCalledExactlyOnceWith({
      message: 'could not find requested subject',
      internalMessage: 'subjectId not provided',
    })
    expect(subject).not.toHaveBeenCalled()
  })

  it('propagates service errors unchanged without sending a response', async () => {
    const error = new Error('Core unavailable')
    const retrieveSubject = vi.fn().mockRejectedValue(error)
    const request = { params: { subjectId }, log: {}, server: { services: { subject: () => ({ retrieveSubject }) } } }
    const reply = { status: vi.fn(), send: vi.fn() }

    await expect(retrieveSubjectOveerviewController(request as never, reply as never)).rejects.toBe(error)
    expect(reply.status).not.toHaveBeenCalled()
    expect(reply.send).not.toHaveBeenCalled()
  })

  it.each([
    {
      status: 404,
      data: { code: 'SUBJECT_NOT_FOUND', message: 'Subject not found' },
      expectedBody: { code: 'SUBJECT_NOT_FOUND', message: 'Subject not found' },
    },
    {
      status: 503,
      data: { message: 'Private database details' },
      expectedBody: { code: 'UPSTREAM_UNAVAILABLE', message: 'An upstream service is temporarily unavailable' },
    },
  ])('serializes upstream $status errors through the shared handler', async ({ status, data, expectedBody }) => {
    const { server, retrieveSubject } = await setup()
    retrieveSubject.mockRejectedValue(
      new HttpClientError({ cause: new Error('upstream failure'), status, data, message: 'Core API request failed' }),
    )

    const response = await server.inject({ url, headers })

    expect(response.statusCode).toBe(status)
    expect(response.json()).toEqual(expectedBody)
  })
})
