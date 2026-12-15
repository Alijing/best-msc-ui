/**
 * 代理 whatslink.link 图片：服务端带原站 Referer，规避前端直连 429。
 * GET /api/proxy/whatslink?url=
 */
import { createError, getQuery, isError, parseCookies, setHeader } from 'h3'

// 与原站预览请求一致的浏览器 UA
const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36'

// 仅允许该主机，防止 SSRF
const ALLOWED_HOST = 'whatslink.link'

// 原站图片请求使用的 Referer
const WHATS_LINK_REFERER = 'https://whatslink.info/'

export default defineEventHandler(async (event) => {
  const cookies = parseCookies(event)
  if (!cookies.auth_token) {
    throw createError({ statusCode: 401, message: '未登录' })
  }

  const { url: rawUrl } = getQuery(event)
  if (typeof rawUrl !== 'string' || !rawUrl) {
    throw createError({ statusCode: 422, message: '缺少 url 参数' })
  }

  let target: URL
  try {
    target = new URL(rawUrl)
  } catch {
    throw createError({ statusCode: 422, message: 'url 无效' })
  }

  if (target.protocol !== 'https:' || target.hostname !== ALLOWED_HOST) {
    throw createError({ statusCode: 422, message: '仅支持 whatslink.link 图片' })
  }

  try {
    const response = await $fetch.raw(target.toString(), {
      method: 'GET',
      responseType: 'arrayBuffer',
      headers: {
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
        'User-Agent': BROWSER_UA,
        Referer: WHATS_LINK_REFERER,
      },
    })

    const bytes = Buffer.from(response._data as ArrayBuffer)
    const contentType = response.headers.get('content-type') || ''

    if (!bytes.length || !contentType.startsWith('image/')) {
      throw createError({
        statusCode: 502,
        message: '上游未返回有效图片',
      })
    }

    setHeader(event, 'Content-Type', contentType)
    setHeader(event, 'Content-Length', bytes.length)
    setHeader(event, 'Cache-Control', 'private, max-age=3600')
    return bytes
  } catch (error: unknown) {
    if (isError(error)) {
      throw error
    }

    const detail = error as {
      statusCode?: number
      status?: number
      message?: string
    }
    throw createError({
      statusCode: detail.statusCode || detail.status || 502,
      message: detail.message || '图片代理失败',
    })
  }
})
