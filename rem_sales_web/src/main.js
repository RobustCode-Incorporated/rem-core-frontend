import { createApp } from 'vue'
import axios from 'axios'
import { createPinia } from 'pinia'
import VueApexCharts from 'vue3-apexcharts'
import App from './App.vue'
import router from './router'
import { i18n } from './i18n.js'
import { redirectWhenSubscriptionEnds } from './utils/subscription.js'

redirectWhenSubscriptionEnds(router)

// A slow network gets an answer to look at, never an endless wait (FlexPaie itself is given 30 s).
axios.defaults.timeout = 45000

const app = createApp(App)

app.use(createPinia())
app.use(router)
app.use(i18n)
app.use(VueApexCharts)

app.mount('#app')
