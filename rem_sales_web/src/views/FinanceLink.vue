<template>
  <div class="link-container">
    <img src="../assets/RobustCodelogowhite.png" alt="Logo REM" class="brand-logo" />
    <section class="link-card">
      <h1>{{ $t('financeLink.title') }}</h1>
      <p v-if="!state" class="link-error" role="alert">{{ $t('financeLink.invalid') }}</p>
      <template v-else>
        <p>{{ $t('financeLink.intro') }}</p>
        <p v-if="companyName" class="link-company">{{ $t('financeLink.company', { name: companyName }) }}</p>
        <p v-if="!isAdmin" class="link-error" role="alert">{{ $t('financeLink.adminOnly') }}</p>
        <template v-else>
          <p class="link-note">{{ $t('financeLink.consequence') }}</p>
          <p v-if="error" class="link-error" role="alert">{{ error }}</p>
          <button type="button" class="link-confirm" :disabled="busy || !companyName" @click="link">{{ $t('financeLink.confirm') }}</button>
        </template>
        <button type="button" class="link-plain" @click="otherAccount">{{ $t('financeLink.other') }}</button>
      </template>
      <router-link to="/dashboard" class="link-plain">{{ $t('financeLink.cancel') }}</router-link>
    </section>
  </div>
</template>

<script setup>
// Opened by REM Finance for a company that signed up there (ADR-009 of REM Finance). The
// administrator confirms here which ERP company is linked; the signed `state` goes back
// to REM Finance, which checks that the request started in the same session.
import { ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import axios from 'axios'
import { apiUrl } from '../utils/session'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const state = typeof route.query.state === 'string' ? route.query.state : ''
const isAdmin = localStorage.getItem('userRole') === 'ADMIN'
const companyName = ref('')
const busy = ref(false)
const error = ref('')
const headers = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } })

function otherAccount() {
  localStorage.clear()
  // Same address without a session: the router keeps it and opens the sign-in page.
  window.location.reload()
}

async function link() {
  busy.value = true
  error.value = ''
  try {
    const res = await axios.post(`${apiUrl()}/auth/finance-handoff`, { linkState: state }, headers())
    window.location.assign(res.data.url)
  } catch (err) {
    busy.value = false
    error.value = t('financeLink.error')
  }
}

onMounted(async () => {
  if (!state) return
  try {
    const res = await axios.get(`${apiUrl()}/auth/companies/${localStorage.getItem('companyId')}`, headers())
    companyName.value = (res.data.company || res.data).name
  } catch (err) {
    if (err.response?.status === 401) otherAccount()
    else error.value = t('financeLink.error')
  }
})
</script>

<style scoped>
.link-container { min-height: 100vh; box-sizing: border-box; padding: 60px 20px; display: flex; flex-direction: column; align-items: center; background: linear-gradient(135deg, #0f0f0f 0%, #1a1a1a 50%, #0a0a0a 100%); color: #fff; font-family: 'ABeeZee', sans-serif; }
.brand-logo { width: 240px; max-width: 100%; margin-bottom: 30px; }
.link-card { width: 100%; max-width: 520px; box-sizing: border-box; background: #1c1c1e; border: 1px solid #333; border-radius: 16px; padding: 30px; display: flex; flex-direction: column; gap: 14px; line-height: 1.5; color: #d1d1d1; }
.link-card h1 { font-family: 'Ysabeau Office', sans-serif; font-weight: 300; font-size: 1.9rem; color: #fff; margin: 0; }
.link-card p { margin: 0; }
.link-company { color: #fffa00; font-weight: 700; }
.link-note { color: #a0a0a0; font-size: 0.9rem; }
.link-error { color: #fca5a5; }
.link-confirm { background: #fffa00; color: #000; border: none; border-radius: 8px; padding: 14px; font-family: inherit; font-weight: 700; font-size: 1rem; cursor: pointer; }
.link-confirm:disabled { opacity: 0.5; cursor: default; }
.link-plain { background: none; border: none; color: #a0a0a0; font-family: inherit; font-size: 0.9rem; text-align: center; text-decoration: underline; cursor: pointer; }
</style>
