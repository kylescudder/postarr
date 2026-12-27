// The release workflow builds the commit SHA into the image as POSTARR_REVISION.
export const revision = () => process.env.POSTARR_REVISION || 'development'
