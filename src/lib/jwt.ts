/**
 * JWT Utilities for Impersonation
 * Story-046: 用户全生命周期管理后台 - Task B
 */

import { randomBytes } from 'node:crypto'
import { SignJWT, jwtVerify, type JWTPayload } from 'jose'

const processGlobal = globalThis as typeof globalThis & {
  learnMoreDevelopmentJwtSecret?: Uint8Array
}

export function getJwtSecret(): Uint8Array {
  const configuredSecret = process.env.JWT_SECRET || process.env.SUPABASE_JWT_SECRET
  if (configuredSecret) {
    return new TextEncoder().encode(configuredSecret)
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('Missing JWT_SECRET or SUPABASE_JWT_SECRET')
  }

  if (!processGlobal.learnMoreDevelopmentJwtSecret) {
    console.warn('Missing JWT_SECRET or SUPABASE_JWT_SECRET. Using a temporary development JWT key.')
    processGlobal.learnMoreDevelopmentJwtSecret = randomBytes(32)
  }

  return processGlobal.learnMoreDevelopmentJwtSecret
}

export interface ImpersonationTokenPayload extends JWTPayload {
  sessionId: string
  adminId: string
  targetUserId: string
  type: 'impersonation'
}

/**
 * 签发伪装登录 Token
 */
export async function signImpersonationToken(payload: {
  sessionId: string
  adminId: string
  targetUserId: string
  exp: Date
}): Promise<string> {
  const token = await new SignJWT({
    sessionId: payload.sessionId,
    adminId: payload.adminId,
    targetUserId: payload.targetUserId,
    type: 'impersonation',
  } as ImpersonationTokenPayload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(payload.exp)
    .setIssuer('learnmore-admin')
    .setSubject(payload.targetUserId)
    .sign(getJwtSecret())

  return token
}

/**
 * 验证伪装登录 Token
 */
export async function verifyImpersonationToken(
  token: string
): Promise<ImpersonationTokenPayload | null> {
  const secret = getJwtSecret()

  try {
    const { payload } = await jwtVerify(token, secret, {
      issuer: 'learnmore-admin',
    })

    // 验证 payload 类型
    if (
      payload.type !== 'impersonation' ||
      !payload.sessionId ||
      !payload.adminId ||
      !payload.targetUserId
    ) {
      return null
    }

    return payload as ImpersonationTokenPayload
  } catch (error) {
    console.error('[verifyImpersonationToken] Error:', error)
    return null
  }
}

/**
 * 不做签名验证，仅解码 JWT Payload
 * 用于 Token 过期后仍需获取 sessionId 进行审计清理的场景
 * ⚠️ 不能用于安全决策，仅用于追溯审计
 */
export function decodeTokenPayload(token: string): ImpersonationTokenPayload | null {
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return null
    // base64url → base64
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const jsonStr = atob(base64)
    const payload = JSON.parse(jsonStr) as Record<string, unknown>
    if (payload.type !== 'impersonation' || !payload.sessionId) return null
    return payload as ImpersonationTokenPayload
  } catch {
    return null
  }
}

/**
 * 从 Cookie 中解析伪装 Token
 */
export function getImpersonationTokenFromCookie(cookieHeader: string | null): string | null {
  if (!cookieHeader) return null

  const cookies = cookieHeader.split(';').reduce(
    (acc, cookie) => {
      const [key, value] = cookie.trim().split('=')
      acc[key] = value
      return acc
    },
    {} as Record<string, string>
  )

  return cookies['impersonation_token'] || null
}
