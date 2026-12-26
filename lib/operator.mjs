export function localStudio() {
  return (
    process.env.NODE_ENV === 'development' &&
    process.env.OPS_PREVIEW === '1' &&
    process.env.WECHAT_PREVIEW === '1' &&
    process.env.AUTH_DB === '.data/operations-preview.sqlite' &&
    process.env.SITE_ORIGIN === 'http://127.0.0.1:3220'
  )
}
export function sessionCookie(secure) {
  return localStudio() ? 'pix_studio_preview' : (secure ? '__Host-' : '') + 'pix_session'
}
export function canPublish(uid, channel, sql) {
  if (!uid) return false
  if (channel === 'demo') return localStudio()
  return (
    channel === 'web' &&
    (!!sql?.("SELECT 1 FROM records WHERE owner=? AND kind='editor'").get(uid) ||
      [process.env.ADMIN_UIDS, process.env.CONTENT_UIDS].some((ids) =>
        ids
          ?.split(',')
          .map((id) => id.trim())
          .includes(uid),
      ))
  )
}
