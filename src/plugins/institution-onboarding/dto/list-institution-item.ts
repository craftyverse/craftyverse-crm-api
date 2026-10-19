import type { CommonTypes, CrmType } from '@craftyverse/types'

export const transformInstitutionItem = (args: {
  institution: CommonTypes.Institution
  user?: CommonTypes.User
  courseCount?: number
  resourceCount?: number
}): CrmType.institutionOnboarding.ListInstitutionItem => {
  return {
    id: args.institution.id,
    name: args.institution.name,
    type: args.institution.type,
    ...(args.institution.brandImageAssetId !== undefined
      ? { InstitutionImageAssetId: args.institution.brandImageAssetId }
      : {}),
    ...(args.institution.logoAssetId !== undefined ? { logoAssetId: args.institution.logoAssetId } : {}),
    location: {
      city: args.institution.location.city,
      state: args.institution.location.state,
    },
    courseCount: args.courseCount ?? 0,
    facultyCount: args.institution.facultyCount,
    resourceCount: args.resourceCount ?? 0,
    edititedAdmins: args.user ? [{ id: args.user.id }] : [],
    status: args.institution.status,
  }
}
