import { CoreTypes, CrmType } from '@craftyverse/types'
import { Value } from '@sinclair/typebox/value'
import { transformSearchSubjectReply } from './search-subject.dto'

describe('transformSearchSubjectReply', () => {
  const setup = () => {
    const item = Value.Create(CoreTypes.subject.SearchSubjectContentItemSchema)
    item.subject = { ...item.subject, id: 'subject-id', name: 'Computing', code: 'COMP101', status: 'active' }
    const result: CoreTypes.subject.SearchSubjectReply = {
      overallSummary: {
        total: 50,
        collectionTotal: 15,
        byType: { lecture: 50 },
        byProcessingStatus: { ready: 30, pending: 12, processing: 8 },
      },
      data: [item],
      pagination: { page: 2, pageSize: 1, total: 10, totalPages: 10 },
    }
    return { item, result }
  }

  it('uses global totals rather than the current page counts without mutating the input', () => {
    const { item, result } = setup()
    item.resourceSummary = { total: 3, byType: { lecture: 3 }, byProcessingStatus: { pending: 2, ready: 1 } }
    item.collectionCount = 2
    const original = structuredClone(result)

    const response = transformSearchSubjectReply(result)

    expect(response.overallSummary).toEqual({
      totalSubjectCount: 50,
      totalResourcesCount: 50,
      totalCollectionCount: 15,
      totalPublishedCount: 30,
      totalReviewNeededCount: 12,
      totalProcessingCount: 8,
    })
    expect(response.subjects[0]?.totalResourceCount.count).toBe(3)
    expect(response.subjects[0]?.collectionCount.count).toBe(2)
    expect(response.pagination).toEqual(result.pagination)
    expect(Value.Check(CrmType.subject.ListSubjectByFacultyReplySchema, response)).toBe(true)
    expect(result).toEqual(original)
  })

  it.each([null, '2026-10-26T00:00:00.000Z'])('preserves subject timestamps with deletedAt %j', (deletedAt) => {
    const { item, result } = setup()
    item.subject.creationInfo = {
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-10-27T00:00:00.000Z',
      deletedAt,
    }

    const response = transformSearchSubjectReply(result)

    expect(response.subjects[0]?.timestamps).toEqual(item.subject.creationInfo)
    expect(Value.Check(CrmType.subject.SubjectListReplySchema, response)).toBe(true)
  })

  it('maps all supported resource categories and keeps unknown types out of the public breakdown', () => {
    const { item, result } = setup()
    item.resourceSummary = {
      total: 36,
      byProcessingStatus: { pending: 12, ready: 24 },
      byType: { lecture: 1, tutorial: 2, assessment: 3, lab: 4, unit_guide: 5, past_exam: 6, textbook: 7, other: 8 },
    }

    const card = transformSearchSubjectReply(result).subjects[0]

    expect(card?.resourceSummary).toEqual({
      byProcessingStatus: { pending: 12, ready: 24 },
      lectureTypeCount: { label: 'Lectures', count: 1 },
      tutorialTypeCount: { label: 'Tutorials', count: 2 },
      assessmentTypeCount: { label: 'Assessments', count: 3 },
      labsTypeCount: { label: 'Labs', count: 4 },
      unitGuideTypeCount: { label: 'Unit guides', count: 5 },
      pastExamTypeCount: { label: 'Past exams', count: 6 },
      textbookTypeCount: { label: 'Textbooks', count: 7 },
    })
    expect(card?.totalResourceCount.count).toBe(36)
    expect(card).not.toHaveProperty('createdBy')
    expect(card).not.toHaveProperty('owningFaculty')
  })

  it.each([undefined, null, '', 'Study computing'])('handles an optional subject description of %j', (description) => {
    const { item, result } = setup()
    if (description === undefined) delete item.subject.description
    else item.subject.description = description

    const card = transformSearchSubjectReply(result).subjects[0]

    if (description == null) expect(card).not.toHaveProperty('description')
    else expect(card?.description).toBe(description)
  })

  it('preserves each subject processing status counts independently of the overall summary', () => {
    const { item, result } = setup()
    item.resourceSummary.byProcessingStatus = { pending: 2, ready: 1, failed: 3 }
    const other = structuredClone(item)
    other.subject.id = 'other-subject'
    other.resourceSummary.byProcessingStatus = { processing: 4 }
    result.data.push(other)

    const response = transformSearchSubjectReply(result)

    expect(response.subjects.map((subject) => subject.resourceSummary.byProcessingStatus)).toEqual([
      { pending: 2, ready: 1, failed: 3 },
      { processing: 4 },
    ])
    expect(Value.Check(CrmType.subject.SubjectListReplySchema, response)).toBe(true)
  })

  it('returns an empty status breakdown for older Core responses', () => {
    const { item, result } = setup()
    Reflect.deleteProperty(item.resourceSummary, 'byProcessingStatus')

    expect(transformSearchSubjectReply(result).subjects[0]?.resourceSummary.byProcessingStatus).toEqual({})
  })

  it('defaults absent status and resource category counts to zero', () => {
    const { item, result } = setup()
    result.overallSummary.byProcessingStatus = {}
    item.resourceSummary = { total: 0, byType: {}, byProcessingStatus: {} }

    const response = transformSearchSubjectReply(result)

    expect(response.overallSummary).toMatchObject({
      totalPublishedCount: 0,
      totalReviewNeededCount: 0,
      totalProcessingCount: 0,
    })
    const { byProcessingStatus, ...categoryCounts } = response.subjects[0]!.resourceSummary
    expect(byProcessingStatus).toEqual({})
    expect(Object.values(categoryCounts).map(({ count }) => count)).toEqual([0, 0, 0, 0, 0, 0, 0])
  })
})
