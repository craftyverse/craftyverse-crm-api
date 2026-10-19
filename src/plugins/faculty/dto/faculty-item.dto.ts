import type { CommonTypes, CoreTypes, CrmType } from '@craftyverse/types'

export const transformFacultyListItem = (
  faculty: CoreTypes.faculty.ListFacultyItem,
): CrmType.faculty.ListFacultyItem => {
  return {
    id: faculty.id,
    name: faculty.name,
    ...(faculty.description !== undefined ? { description: faculty.description } : {}),
    status: faculty.status,
    ...(faculty.iconKey !== undefined ? { iconKey: faculty.iconKey } : {}),
    ...(faculty.colorKey !== undefined ? { colorKey: faculty.colorKey } : {}),
    subjectCount: faculty.subjectCount,
    resourceCount: faculty.resourceCount,
  }
}

export const transformFaculty = (faculty: CommonTypes.Faculty): CrmType.faculty.RetrieveFacultyReply => {
  return {
    id: faculty.id,
    institutionId: faculty.institution.id,
    createdById: faculty.createdBy.id,
    name: faculty.name,
    type: faculty.type,
    status: faculty.status,
    ...(faculty.description !== undefined ? { description: faculty.description } : {}),
    ...(faculty.iconKey !== undefined ? { iconKey: faculty.iconKey } : {}),
    ...(faculty.colorKey !== undefined ? { colorKey: faculty.colorKey } : {}),
    createdAt: faculty.createdAt,
    updatedAt: faculty.updatedAt,
    ...(faculty.deletedAt !== null ? { deletedAt: faculty.deletedAt } : {}),
  }
}
