/**
 * 将需要防盗链处理的外链图片转为站内代理地址
 */
export function toDisplayImageUrl(url: string): string {
  if (!url) return url

  try {
    const parsed = new URL(url)
    if (parsed.protocol === 'https:' && parsed.hostname === 'whatslink.link') {
      return `/api/proxy/whatslink?url=${encodeURIComponent(url)}`
    }
  } catch {
    // 非绝对 URL 原样返回
  }

  return url
}
