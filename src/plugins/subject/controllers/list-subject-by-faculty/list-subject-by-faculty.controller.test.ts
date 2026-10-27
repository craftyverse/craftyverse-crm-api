import { createApp } from '@/app'
import { HttpClientError } from '@/lib/http/client/http-client'
import { ListSubjectByFacultyRouteOptions, listSubjectByFacultyController } from './list-subject-by-faculty.controller'

const facultyId = 'faculty-id'
const headers = { cookie: 'access_token=valid-access-token' }

const setup = async () => {
  const listSubjectByFaculty = vi.fn()
  const verifyAccessToken = vi.fn().mockResolvedValue({ sub: 'auth0|test-user' })
  const subject = vi.fn().mockReturnValue({ listSubjectByFaculty })
  const server = await createApp({
    logger: false,
    services: {
      auth: vi.fn().mockReturnValue({ verifyAccessToken }) as never,
      subject: subject as never,
    },
  })
  await server.ready()
  return { server, listSubjectByFaculty, verifyAccessToken, subject }
}

describe('list subjects by faculty', () => {
  it.each([
    'page=0',
    'page=-1',
    'page=1.5',
    'page=invalid',
    'pageSize=0',
    'pageSize=101',
    'pageSize=1.5',
    'pageSize=invalid',
  ])('rejects invalid pagination: %s', async (query) => {
    const { server, listSubjectByFaculty } = await setup()
    try {
      const response = await server.inject({ url: `/subject/${facultyId}?${query}`, headers })
      expect(response.statusCode).toBe(400)
      expect(response.json().code).toBe('VALIDATION_ERROR')
      expect(listSubjectByFaculty).not.toHaveBeenCalled()
    } finally {
      await server.close()
    }
  })
})

const coreResponse = {
  overallSummary: {
    total: 30,
    collectionTotal: 12,
    byType: { lecture: 30 },
    byProcessingStatus: { ready: 20, pending: 7, processing: 3 },
  },
  data: [
    {
      subject: {
        id: 'subject-id',
        name: 'Computing',
        code: 'COMP101',
        description: null,
        status: 'active',
        creationInfo: {
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-10-27T00:00:00.000Z',
          deletedAt: null,
        },
        createdBy: { otpHash: 'private' },
      },
      resourceSummary: {
        total: 4,
        byType: { lecture: 2, tutorial: 1, textbook: 1 },
        byProcessingStatus: { ready: 2, pending: 1, processing: 1 },
      },
      collectionCount: 2,
    },
  ],
  pagination: { page: 2, pageSize: 1, total: 8, totalPages: 8 },
}

describe('faculty subject responses', () => {
  it('serializes per-subject processing status counts from Core', async () => {
    const { server, listSubjectByFaculty } = await setup()
    listSubjectByFaculty.mockResolvedValue(coreResponse)
    try {
      const response = await server.inject({ url: `/subject/${facultyId}`, headers })
      expect(response.statusCode).toBe(200)
      expect(response.json().subjects[0].timestamps).toEqual(coreResponse.data[0]!.subject.creationInfo)
      expect(response.json().subjects[0].resourceSummary.byProcessingStatus).toEqual({
        ready: 2,
        pending: 1,
        processing: 1,
      })
    } finally {
      await server.close()
    }
  })

  it.each([{}, undefined])(
    'serializes an empty status breakdown of %j for a subject without resources',
    async (byProcessingStatus) => {
      const { server, listSubjectByFaculty } = await setup()
      listSubjectByFaculty.mockResolvedValue({
        ...coreResponse,
        data: coreResponse.data.map((item) => ({
          ...item,
          resourceSummary: {
            total: 0,
            byType: {},
            ...(byProcessingStatus !== undefined ? { byProcessingStatus } : {}),
          },
        })),
      })
      try {
        const response = await server.inject({ url: `/subject/${facultyId}`, headers })
        expect(response.statusCode).toBe(200)
        expect(response.json().subjects[0].resourceSummary.byProcessingStatus).toEqual({})
      } finally {
        await server.close()
      }
    },
  )

  it.each([undefined, 0])('serializes a Core collection total of %s', async (collectionTotal) => {
    const { server, listSubjectByFaculty } = await setup()
    const summary: Omit<typeof coreResponse.overallSummary, 'collectionTotal'> & { collectionTotal?: number } = {
      ...coreResponse.overallSummary,
    }
    delete summary.collectionTotal
    listSubjectByFaculty.mockResolvedValue({
      ...coreResponse,
      overallSummary: { ...summary, ...(collectionTotal !== undefined ? { collectionTotal } : {}) },
    })
    try {
      const response = await server.inject({ url: `/subject/${facultyId}`, headers })
      expect(response.statusCode).toBe(200)
      expect(response.json().overallSummary.totalCollectionCount).toBe(0)
    } finally {
      await server.close()
    }
  })

  it('rejects unauthenticated requests before resolving the subject service', async () => {
    expect(ListSubjectByFacultyRouteOptions.config.requiresAccessToken).toBe(true)
    const { server, listSubjectByFaculty, subject } = await setup()
    try {
      const response = await server.inject(`/subject/${facultyId}`)
      expect(response.statusCode).toBe(401)
      expect(response.json()).toEqual({ code: 'UNAUTHORIZED', message: 'Authentication required' })
      expect(subject).not.toHaveBeenCalled()
      expect(listSubjectByFaculty).not.toHaveBeenCalled()
    } finally {
      await server.close()
    }
  })

  it('rejects invalid access tokens before calling the subject service', async () => {
    const { server, listSubjectByFaculty, verifyAccessToken } = await setup()
    verifyAccessToken.mockRejectedValue(new Error('Expired token'))
    try {
      const response = await server.inject({ url: `/subject/${facultyId}`, headers })
      expect(response.statusCode).toBe(401)
      expect(listSubjectByFaculty).not.toHaveBeenCalled()
    } finally {
      await server.close()
    }
  })

  it('maps public cards and overall totals, preserving pagination and excluding query scope overrides', async () => {
    const { server, listSubjectByFaculty } = await setup()
    listSubjectByFaculty.mockResolvedValue(coreResponse)
    try {
      const response = await server.inject({
        url: `/subject/${facultyId}?q=COMP&semester=1&offeringYear=2026&subjectLecturer=user-id&page=2&pageSize=1&facultyId=other&institutionId=other`,
        headers,
      })
      expect(response.statusCode).toBe(200)
      expect(listSubjectByFaculty).toHaveBeenCalledExactlyOnceWith({
        facultyId,
        filters: { q: 'COMP', semester: '1', offeringYear: '2026', subjectLecturer: 'user-id', page: 2, pageSize: 1 },
      })
      expect(response.json()).toEqual({
        overallSummary: {
          totalSubjectCount: 30,
          totalResourcesCount: 30,
          totalCollectionCount: 12,
          totalPublishedCount: 20,
          totalReviewNeededCount: 7,
          totalProcessingCount: 3,
        },
        subjects: [
          {
            id: 'subject-id',
            name: 'Computing',
            code: 'COMP101',
            updateStatus: 'active',
            timestamps: coreResponse.data[0]!.subject.creationInfo,
            totalResourceCount: { label: 'Resources', count: 4 },
            collectionCount: { label: 'Collections', count: 2 },
            resourceSummary: {
              byProcessingStatus: { ready: 2, pending: 1, processing: 1 },
              lectureTypeCount: { label: 'Lectures', count: 2 },
              tutorialTypeCount: { label: 'Tutorials', count: 1 },
              assessmentTypeCount: { label: 'Assessments', count: 0 },
              labsTypeCount: { label: 'Labs', count: 0 },
              unitGuideTypeCount: { label: 'Unit guides', count: 0 },
              pastExamTypeCount: { label: 'Past exams', count: 0 },
              textbookTypeCount: { label: 'Textbooks', count: 1 },
            },
          },
        ],
        pagination: coreResponse.pagination,
      })
    } finally {
      await server.close()
    }
  })

  it('preserves overall totals on an empty page and defaults pagination', async () => {
    const { server, listSubjectByFaculty } = await setup()
    listSubjectByFaculty.mockResolvedValue({
      ...coreResponse,
      data: [],
      overallSummary: { ...coreResponse.overallSummary, byProcessingStatus: {} },
    })
    try {
      const response = await server.inject({ url: `/subject/${facultyId}`, headers })
      expect(response.statusCode).toBe(200)
      expect(response.json().subjects).toEqual([])
      expect(response.json().overallSummary).toEqual({
        totalSubjectCount: 30,
        totalResourcesCount: 30,
        totalCollectionCount: 12,
        totalPublishedCount: 0,
        totalReviewNeededCount: 0,
        totalProcessingCount: 0,
      })
      expect(listSubjectByFaculty).toHaveBeenCalledWith({ facultyId, filters: { page: 1, pageSize: 20 } })
    } finally {
      await server.close()
    }
  })

  it('rejects a missing faculty ID before calling the service', async () => {
    const subject = vi.fn()
    const request = { params: { facultyId: '' }, log: { error: vi.fn() }, server: { services: { subject } } }
    await expect(listSubjectByFacultyController(request as never, {} as never)).rejects.toMatchObject({
      statusCode: 400,
    })
    expect(subject).not.toHaveBeenCalled()
  })

  it('propagates service errors unchanged', async () => {
    const error = new Error('Core unavailable')
    const listSubjectByFaculty = vi.fn().mockRejectedValue(error)
    const request = {
      params: { facultyId },
      query: {},
      log: {},
      server: { services: { subject: () => ({ listSubjectByFaculty }) } },
    }
    await expect(listSubjectByFacultyController(request as never, {} as never)).rejects.toBe(error)
  })

  it.each([
    {
      status: 404,
      data: { code: 'FACULTY_NOT_FOUND', message: 'Faculty not found' },
      expectedStatus: 404,
      expectedBody: { code: 'FACULTY_NOT_FOUND', message: 'Faculty not found' },
    },
    {
      status: 503,
      data: { message: 'Private database details' },
      expectedStatus: 503,
      expectedBody: { code: 'UPSTREAM_UNAVAILABLE', message: 'An upstream service is temporarily unavailable' },
    },
  ])(
    'serializes upstream $status errors through the shared error handler',
    async ({ status, data, expectedStatus, expectedBody }) => {
      const { server, listSubjectByFaculty } = await setup()
      listSubjectByFaculty.mockRejectedValue(
        new HttpClientError({ cause: new Error('upstream failure'), status, data, message: 'Core API request failed' }),
      )
      try {
        const response = await server.inject({ url: `/subject/${facultyId}`, headers })
        expect(response.statusCode).toBe(expectedStatus)
        expect(response.json()).toEqual(expectedBody)
      } finally {
        await server.close()
      }
    },
  )
})
