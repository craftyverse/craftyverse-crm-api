import type { CoreTypes, CrmType } from '@craftyverse/types'

export const transformFacultyItem = (
  facultyResponse: CoreTypes.faculty.CreateFacultyReply,
): CrmType.institutionOnboarding.CreateFacultyReply => {
  return {
    id: facultyResponse.id,
    institutionId: facultyResponse.institution.id,
    name: facultyResponse.name,
    code: facultyResponse.code,
    type: facultyResponse.type,
    status: facultyResponse.status,
    ...(facultyResponse.description != null ? { description: facultyResponse.description } : {}),
  }
}
