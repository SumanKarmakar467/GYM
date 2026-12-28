import { createRemoteJWKSet, jwtVerify } from "jose";

const JWKS_URL = new URL(
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
);
const JWKS = createRemoteJWKSet(JWKS_URL);

const getFirebaseProjectId = () => process.env.FIREBASE_PROJECT_ID;

export const verifyFirebaseIdToken = async (idToken) => {
  if (!idToken || typeof idToken !== "string") {
    throw new Error("Missing Firebase ID token.");
  }

  const projectId = getFirebaseProjectId();

  if (!projectId) throw Error("Firebase not configured");
  const { payload } = await jwtVerify(idToken, JWKS, {
    issuer: `https://securetoken.google.com/${projectId}`,
    audience: projectId,
  });

  if (
    payload.email_verified !== true ||
    !payload.sub ||
    payload.sub.length > 128 ||
    (payload.user_id && payload.user_id !== payload.sub)
  )
    throw Error("Invalid identity");
  return payload;
};
