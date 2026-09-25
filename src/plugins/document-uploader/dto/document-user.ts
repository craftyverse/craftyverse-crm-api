import type { CommonTypes, CrmType } from '@craftyverse/types'

/** Maps a Core API user to the public CRM user shape, omitting credential and OTP fields. */
export const transformDocumentUser = (user: CommonTypes.User): CrmType.common.CurrentUser => {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    status: user.status,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    role: user.role,
  }
}
