<template>
  <div class="login-container">
    <div class="left-panel">
      <div class="branding">
        <img src="../assets/RobustCodelogowhite.png" alt="Logo REM" class="logo-rem" />
        <h1 class="title">ROBUST ENTERPRISE MANAGEMENT</h1>
      </div>
    </div>

    <div class="right-panel">
      <div class="form-wrapper">
        <h1 class="form-title">{{ $t('register.title') }}</h1>

        <div class="oauth-buttons">
          <button type="button" class="oauth-btn" @click="startOAuth('google')">
            <svg class="oauth-icon" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
            {{ $t('oauth.google') }}
          </button>
          <button type="button" class="oauth-btn" @click="startOAuth('microsoft')">
            <svg class="oauth-icon" viewBox="0 0 23 23" aria-hidden="true"><path fill="#f35325" d="M1 1h10v10H1z"/><path fill="#81bc06" d="M12 1h10v10H12z"/><path fill="#05a6f0" d="M1 12h10v10H1z"/><path fill="#ffba08" d="M12 12h10v10H12z"/></svg>
            {{ $t('oauth.microsoft') }}
          </button>
        </div>
        <div class="oauth-divider"><span>{{ $t('oauth.or') }}</span></div>

        
        <form class="login-form" @submit.prevent="handleRegister">
          <div class="name-row">
            <div class="input-half">
              <label>{{ $t('register.country') }}</label>
              <input v-model="form.country" :placeholder="$t('register.countryPlaceholder')" required />
            </div>
            <div class="input-half">
              <label>{{ $t('register.currency') }}</label>
              <select v-model="form.currency" class="currency-select" required>
                <option value="USD">Dollar Américain (USD)</option>
                <option value="EUR">Euro (EUR)</option>
                <option value="CDF">Franc Congolais (CDF)</option>
                <option value="XOF">Franc CFA (XOF)</option>
              </select>
            </div>
          </div>

          <!-- Pays d'abord : les suggestions de noms viennent du registre officiel de ce pays. -->
          <label for="register-company-name">{{ $t('register.companyName') }}</label>
          <CompanyNameCombobox
            v-model="form.companyName"
            input-id="register-company-name"
            :country="registryCountry(form.country)"
            :placeholder="$t('register.companyPlaceholder')"
            required
            @select="onRegistrySelect"
          />

          <div class="name-row">
            <div class="input-half">
              <label>{{ $t('register.firstName') }}</label>
              <input v-model="form.firstName" :placeholder="$t('register.firstNamePlaceholder')" required />
            </div>
            <div class="input-half">
              <label>{{ $t('register.lastName') }}</label>
              <input v-model="form.lastName" :placeholder="$t('register.lastNamePlaceholder')" required />
            </div>
          </div>

          <label>{{ $t('register.email') }}</label>
          <input v-model="form.email" type="email" :placeholder="$t('register.emailPlaceholder')" required />

          <label>{{ $t('register.password') }}</label>
          <div class="password-wrapper">
            <input 
              v-model="form.password" 
              :type="showPassword ? 'text' : 'password'" 
              placeholder="••••••••" 
              required 
            />
            <button 
              type="button" 
              class="toggle-password" 
              @click="showPassword = !showPassword"
              :aria-label="showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'"
            >
              <svg v-if="showPassword" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="eye-icon">
                <path stroke-linecap="round" stroke-linejoin="round" d="M3.98 8.223A10.477 10.477 0 0 0 1.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.451 10.451 0 0 1 12 4.5c4.756 0 8.773 3.162 10.065 7.498a10.522 10.522 0 0 1-4.293 5.774M6.228 6.228 3 3m3.228 3.228 3.65 3.65m7.894 7.894L21 21m-3.228-3.228-3.65-3.65m0 0a3 3 0 1 1-4.243-4.243m4.243 4.243L9.35 9.35" />
              </svg>
              
              <svg v-else xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="eye-icon">
                <path stroke-linecap="round" stroke-linejoin="round" d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z" />
                <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
              </svg>
            </button>
          </div>

          <div class="consent-block">
            <label class="consent-label">
              <input v-model="form.acceptedConfidentialityAgreement" type="checkbox" />
              <span>
                {{ $t('register.consentBefore') }}
                <router-link to="/confidentiality-agreement" target="_blank">{{ $t('register.consentLink') }}</router-link>
                {{ $t('register.consentAfter') }}
              </span>
            </label>
          </div>

          <div v-if="error" class="error-msg">{{ error }}</div>

          <button type="submit" :disabled="loading">
            {{ loading ? $t('register.submitLoading') : $t('register.submit') }}
          </button>
        </form>

        <p class="register-text">
          {{ $t('register.hasAccount') }}
          <router-link to="/login">{{ $t('register.signIn') }}</router-link>
        </p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import axios from 'axios'
import { useRouter } from 'vue-router'
import { apiUrl, startOAuth } from '../utils/session'
import CompanyNameCombobox from '../components/CompanyNameCombobox.vue'
import { registryCountry } from '../utils/companySuggestions'

const router = useRouter()
const { t } = useI18n()
const loading = ref(false)
const error = ref('')

const showPassword = ref(false)

const form = reactive({
  companyName: '',
  country: '',
  currency: 'USD',
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  // Filled only when a suggestion from the official registry is picked.
  registryId: null,
  registrySource: null
})

const onRegistrySelect = (ref) => {
  form.registryId = ref?.registryId || null
  form.registrySource = ref?.registrySource || null
}

const handleRegister = async () => {
  loading.value = true
  error.value = ''
  try {
    await axios.post(`${apiUrl()}/auth/register`, form)
    alert(t('register.successAlert'))
    router.push('/login')
  } catch (err) {
    error.value = err.response?.data?.error || t('common.error')
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
/* Base */
.login-container {
  display: flex;
  min-height: 100svh;
  font-family: 'ABeeZee', sans-serif;
}

/* 🌟 NOUVEAU LEFT PANEL : Identique à la page de Login (Responsive & Élastique) */
.left-panel { 
  width: 40%; 
  background-color: #000000; 
  display: flex; 
  align-items: center; 
  justify-content: center; 
  padding: 0 10%; 
  box-sizing: border-box; 
}

.branding { 
  display: flex; 
  flex-direction: column; 
  align-items: center; 
  text-align: center; 
  width: 100%; 
}

.logo-rem { 
  width: 100%; 
  max-width: 320px; 
  height: auto; 
  margin-bottom: 25px; 
}

.title { 
  color: #FFFAFA; 
  font-size: min(1.8vw, 30px); /* S'adapte au pixel près au zoom */
  letter-spacing: 2px; 
  font-weight: 300; 
  white-space: nowrap; 
  font-family: 'Ysabeau Office', sans-serif; 
  margin: 0;
}

/* Formulaire et layout de droite */
.right-panel {
  flex: 1;
  background-color: #FFFAFA;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}
.form-wrapper { width: 100%; max-width: 450px; }
.oauth-divider { display: flex; align-items: center; gap: 12px; margin: 18px 0; color: #999; font-size: 0.85rem; }
.oauth-divider::before, .oauth-divider::after { content: ''; flex: 1; height: 1px; background: #e2e2e2; }
.oauth-buttons { display: flex; flex-direction: column; gap: 10px; }
.oauth-btn { width: 100%; display: flex; align-items: center; justify-content: center; gap: 10px; padding: 12px; background: #fff; color: #000; border: 1px solid #ddd; border-radius: 8px; font-weight: 500; cursor: pointer; font-family: inherit; font-size: 0.95rem; }
.oauth-btn:hover { border-color: #000; }
.oauth-icon { width: 20px; height: 20px; }
.form-title { font-size: 22px; font-weight: bold; margin-bottom: 24px; color: #000; }
.login-form label { font-weight: 600; margin-bottom: 5px; display: block; color: #333; font-size: 0.9rem; }
.login-form input, .currency-select { width: 100%; padding: 12px; margin-bottom: 20px; border: 1px solid #ddd; border-radius: 8px; box-sizing: border-box; font-family: inherit; }
.currency-select { background-color: #fff; cursor: pointer; }
.name-row { display: flex; gap: 15px; }
.input-half { flex: 1; }

/* Mot de passe et Icône Œil */
.password-wrapper {
  position: relative;
  width: 100%;
}
.password-wrapper input {
  padding-right: 45px; 
}
.toggle-password {
  position: absolute;
  right: 12px;
  top: 36%;
  transform: translateY(-50%);
  background: none;
  border: none;
  cursor: pointer;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: auto !important; 
  color: #707070 !important;
}

.eye-icon {
  width: 22px;
  height: 22px;
  transition: color 0.2s ease;
}

.toggle-password:hover {
  color: #000 !important;
}

/* Boutons & Textes */
.login-form button[type="submit"] { width: 100%; background-color: #000; color: #fff; padding: 15px; border: none; border-radius: 8px; font-weight: bold; cursor: pointer; margin-top: 10px; }
.error-msg { color: #d32f2f; margin-bottom: 15px; font-size: 0.85rem; font-weight: bold; }
.register-text { margin-top: 20px; text-align: center; color: #707070; }
.register-text a { color: #000; font-weight: bold; text-decoration: none; }

@media (max-width: 768px) { 
  .login-container {
    display: block;
  }
  .left-panel { display: none; }
  .right-panel {
    min-height: 100svh;
    align-items: flex-start;
    padding: 28px 16px;
  }
  .form-wrapper {
    max-width: none;
  }
  .name-row {
    grid-template-columns: 1fr;
    display: grid;
    gap: 0;
  }
  .form-title {
    font-size: 1.25rem;
  }
}
</style>
