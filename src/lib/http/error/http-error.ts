export const getUpstreamMessage = (data: unknown) => {
  if (typeof data === 'object' && data !== null && 'message' in data && typeof data.message === 'string') {
    return data.message
  }

  return undefined
}
