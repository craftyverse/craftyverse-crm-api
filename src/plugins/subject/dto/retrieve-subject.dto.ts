import type { CoreTypes, CrmType } from '@craftyverse/types'

/**
 * Maps Core subject details, offerings, and shared resources to the public CRM overview.
 * Academic periods are included only when both dates are available, as required by CRM.
 *
 * @param response - Subject retrieval response returned by the Core API.
 * @returns Subject information, offerings, and shared resources without internal Core fields.
 */
export const transformRetrieveSubjectOverviewReply = (
  response: CoreTypes.subject.RetireveSubjectReply,
): CrmType.subject.RetrieveSubjectOverviewReply => {
  const { subject, recentOfferings, sharedResources } = response

  return {
    subjectInformation: {
      name: subject.name,
      code: subject.code,
      status: subject.status,
      ...(subject.description != null ? { description: subject.description } : {}),
    },
    ...(recentOfferings !== undefined
      ? {
          subjectOfferings: recentOfferings.map((offering) => ({
            deliveryMode: offering.deliveryMode,
            status: offering.status,
            ...(offering.academicPeriod?.startsOn != null && offering.academicPeriod.endsOn != null
              ? {
                  academicPeriod: {
                    name: offering.academicPeriod.name,
                    startsOn: offering.academicPeriod.startsOn,
                    endsOn: offering.academicPeriod.endsOn,
                  },
                }
              : {}),
            ...(offering.staff !== undefined
              ? {
                  teachingStaff: offering.staff.map((staff) => ({
                    name: `${staff.firstName} ${staff.lastName}`.trim(),
                    type: staff.role,
                  })),
                }
              : {}),
            ...(offering.enrolledStudentCount !== undefined
              ? { enrolledStudentCount: offering.enrolledStudentCount }
              : {}),
          })),
        }
      : {}),
    ...(sharedResources !== undefined
      ? {
          sharedResources: sharedResources.map((resource) => ({
            type: resource.resourceType,
            documentName: resource.originalFilename ?? resource.title,
            visibility: resource.visibility,
            createdAt: resource.TimestampSchema.createdAt,
            updatedAt: resource.TimestampSchema.updatedAt ?? resource.TimestampSchema.createdAt,
          })),
        }
      : {}),
  }
}
