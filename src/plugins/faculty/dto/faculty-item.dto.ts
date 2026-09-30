import type { CoreTypes, CrmType } from '@craftyverse/types'

export const transformFacultyItem = (faculty: CoreTypes.faculty.ListFacultyItem): CrmType.faculty.ListFacultyItem => {
  return {
    id: faculty.id,
    name: faculty.name,
    ...(faculty.description !== undefined ? { description: faculty.description } : {}),
    status: faculty.status,
    iconKey: faculty.iconKey,
    colorKey: faculty.colorKey,
    subjectCount: faculty.subjectCount,
    resourceCount: faculty.resourceCount,
  }
}
