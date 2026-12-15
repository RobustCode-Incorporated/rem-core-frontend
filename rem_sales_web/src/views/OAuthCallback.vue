<template>
  <div class="callback-page">
    <img src="../assets/RobustCodelogowhite.png" alt="Logo REM" class="logo" />
    <p v-if="!error" class="status"><span class="loader"></span>{{ $t('oauth.signingIn') }}</p>
    <div v-else class="error-box">
      <p>{{ error }}</p>
      <router-link to="/login">{{ $t('register.signIn') }}</router-link>
    </div>
  </div>
</template>

<script setup>
// Google / Microsoft come back here (through the API) with, in the URL fragment:
//   #code=…    a one-time code for an existing account → exchanged for a session
//   #signup=…  a sign-up ticket for a new person → company onboarding
// The fragment never reaches a server and is wiped from the address bar at once.
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import axios from 'axios'
import { apiUrl, storeSession } from '../utils/session'

const router = useRouter()
const { t } = useI18n()
const error = ref('')

onMounted(async () => {
  const params = new URLSearchParams(window.location.hash.slice(1))
  window.history.replaceState(null, '', window.location.pathname)

  const signup = params.get('signup')
  if (signup) {
    sessionStorage.setItem('oauthSignupTicket', signup)
    router.replace('/onboarding')
    return
  }

  const code = params.get('code')
  if (!code) {
    error.value = t('oauth.errors.default')
    return
  }
  try {
    const res = await axios.post(`${apiUrl()}/auth/oauth/exchange`, { code })
    storeSession(res.data, router)
  } catch (err) {
    error.value = err.response?.status === 401 ? t('oauth.errors.expired') : t('oauth.errors.default')
  }
})
</script>

<style scoped>
.callback-page { min-height: 100svh; background: #000; color: #FFFAFA; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 28px; font-family: 'ABeeZee', sans-serif; padding: 24px; text-align: center; }
.logo { width: 240px; max-width: 70%; }
.status { display: flex; align-items: center; gap: 12px; color: #ccc; }
.loader { width: 18px; height: 18px; border: 3px solid rgba(255,255,255,0.25); border-top-color: #fff; border-radius: 50%; animation: spin 1s linear infinite; }
.error-box p { margin: 0 0 14px; color: #fca5a5; }
.error-box a { color: #fff; font-weight: bold; }
@keyframes spin { to { transform: rotate(360deg); } }
</style>
