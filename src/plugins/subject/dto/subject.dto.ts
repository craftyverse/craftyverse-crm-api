import type { CoreTypes, CrmType } from '@craftyverse/types'

export const transformSubject = (subject: CoreTypes.subject.CreateSubjectReply): CrmType.subject.CreateSubjectReply => {
  return {
    id: subject.id,
    owningFaculty: subject.owningFaculty,
    createdBy: subject.createdBy,
    type: subject.type,
    name: subject.name,
    code: subject.code,
    ...(subject.abbreviatedName !== undefined ? { abbreviatedName: subject.abbreviatedName } : {}),
    ...(subject.description !== undefined ? { description: subject.description } : {}),
    ...(subject.themeColor !== undefined ? { themeColor: subject.themeColor } : {}),
    ...(subject.brandImageAssetId !== undefined ? { brandImageAssetId: subject.brandImageAssetId } : {}),
    status: subject.status,
    ...(subject.courses !== undefined ? { courses: subject.courses } : {}),
    ...(subject.offerings !== undefined ? { offerings: subject.offerings } : {}),
    creationInfo: subject.creationInfo,
  }
}
