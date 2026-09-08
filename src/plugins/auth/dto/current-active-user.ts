import type { CoreTypes, CrmType } from '@craftyverse/types'

export type CurrentActiveUserDto = CrmType.auth.CurrentActiveUserResponse

export const transformCurrentActiveUser = (user: CoreTypes.user.RetrieveUserReply): CurrentActiveUserDto => {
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
