import type { CommonTypes, CrmType } from '@craftyverse/types'

export const transformListFacultyItem = (
  faculty: CommonTypes.Faculty,
): CrmType.institutionOnboarding.ListFacultyItem => {
  return {
    name: faculty.name,
    code: faculty.code,
    ...(faculty.description !== undefined ? { description: faculty.description } : {}),
  }
}
