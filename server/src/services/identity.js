import { getApps, initializeApp, cert } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { config } from '../config/env.js'
import { AppError, AuthenticationError } from '../utils/errors.js'
export async function verifyProvider(idToken) {
  if (typeof idToken !== 'string' || !idToken)
    throw new AuthenticationError('Verified sign-in required')
  const { projectId, clientEmail, privateKey } = config.firebase
  if (!projectId) throw new AppError('Provider unavailable', 503)
  try {
    const app =
      getApps()[0] ||
      initializeApp({
        projectId,
        ...(clientEmail && privateKey
          ? {
              credential: cert({
                projectId,
                clientEmail,
                privateKey: privateKey.replace(/\\n/g, '\n'),
              }),
            }
          : {}),
      })
    const claim = await getAuth(app).verifyIdToken(idToken)
    if (!claim.email_verified || !claim.email) throw Error()
    return claim
  } catch (err) {
    console.error('Firebase token verification failed:', err.code || err.message)
    throw new AuthenticationError('Use a verified provider account')
  }
}
