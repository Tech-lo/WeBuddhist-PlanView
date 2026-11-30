import axios from "axios"
import { auth } from "@/firebase"
import { loadGuestIdentity } from "@/auth/identity"

const tokenRaw = import.meta.env.VITE_TOKEN
const token = typeof tokenRaw === "string" ? tokenRaw.trim() : ""
const baseURL = import.meta.env.VITE_BACKEND_BASE_URL

const api = axios.create({
  ...(baseURL ? { baseURL } : {}),
  ...(token
    ? {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    : {}),
})

// A signed-in Firebase user is sent as a bearer (the backend accepts Firebase
// ID tokens directly), overriding the static VITE_TOKEN. Otherwise a guest
// sends their browser's guest key so posts and prayers are attributed to them.
api.interceptors.request.use(async (config) => {
  const user = auth.currentUser
  if (user) {
    const idToken = await user.getIdToken()
    config.headers.set("Authorization", `Bearer ${idToken}`)
    return config
  }
  const guest = loadGuestIdentity()
  if (guest) {
    // A guest must not post as whoever the static dev token belongs to.
    config.headers.delete("Authorization")
    config.headers.set("X-Guest-Key", guest.key)
  }
  return config
})

export default api
