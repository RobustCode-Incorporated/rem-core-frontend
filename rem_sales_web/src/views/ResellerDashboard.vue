<template>
  <div class="dashboard-container">
    <header class="top-navbar">
      <div class="brand-zone">
        <img src="../assets/RobustCodelogowhite.png" alt="Logo REM" class="logo-top" />
        <h1 class="brand-title">ROBUST ENTERPRISE MANAGEMENT</h1>
      </div>

      <button class="mobile-menu-toggle" @click="toggleMobileMenu" aria-label="Ouvrir le menu">
        {{ isMobileMenuOpen ? $t('common.close') : $t('common.menu') }}
      </button>

      <div class="nav-right desktop-nav-right">
        <nav class="nav-menu">
          <button v-for="tab in tabs" :key="tab.id" 
                  :class="['nav-item', { active: currentTab === tab.id }]"
                  @click="selectTab(tab.id)">
            {{ $t(tab.key) }}
          </button>
        </nav>
        <div class="lang-btn-group">
          <button @click="setLocale('fr')" :class="['lang-btn', { 'lang-btn-active': currentLocale === 'fr' }]">FR</button>
          <button @click="setLocale('en')" :class="['lang-btn', { 'lang-btn-active': currentLocale === 'en' }]">EN</button>
        </div>
        <button @click="logout" class="logout-btn">{{ $t('common.logout') }}</button>
      </div>
    </header>

    <Transition name="mobile-overlay-fade">
      <div v-if="isMobileMenuOpen" class="mobile-menu-overlay" @click="closeMobileMenu"></div>
    </Transition>

    <Transition name="mobile-menu-slide">
      <aside v-if="isMobileMenuOpen" class="mobile-menu-panel" @click.stop>
        <nav class="mobile-nav-menu">
          <button
            v-for="tab in tabs"
            :key="`mobile-${tab.id}`"
            :class="['mobile-nav-item', { active: currentTab === tab.id }]"
            @click="selectTab(tab.id)"
          >
            {{ $t(tab.key) }}
          </button>
        </nav>
        <div class="mobile-lang-group">
          <button @click="setLocale('fr')" :class="['mobile-lang-btn', { active: currentLocale === 'fr' }]">FR</button>
          <button @click="setLocale('en')" :class="['mobile-lang-btn', { active: currentLocale === 'en' }]">EN</button>
        </div>
        <button @click="logoutAndCloseMenu" class="mobile-logout-btn">{{ $t('common.logout') }}</button>
      </aside>
    </Transition>

    <main class="content-area">
      <section class="content-body">
        <component :is="activeComponent" />
      </section>
    </main>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { setLocale } from '../i18n.js';
import { clearSession, pendingSale } from '../utils/requestKeys.js';

// Imports des modules applicatifs
import DashboardStats from '../components/DashboardStats.vue';
import QuickSale from '../components/QuickSale.vue';
import RestockModule from '../components/RestockModule.vue';
import SalesHistory from '../components/SalesHistory.vue';
import GeolocationModule from '../components/GeolocationModule.vue';

const router = useRouter();
const { t, locale } = useI18n();
const currentLocale = computed(() => locale.value);
const currentTab = ref('dashboard');
const isMobileMenuOpen = ref(false);

// Structure des onglets nettoyée de toute pollution visuelle
const tabs = [
  { id: 'dashboard', key: 'resellerDash.overview' },
  { id: 'pos', key: 'resellerDash.cashRegister' },
  { id: 'restock', key: 'resellerDash.stockOrder' },
  { id: 'history', key: 'resellerDash.history' },
  { id: 'geo', key: 'resellerDash.position' }
];

const activeComponent = computed(() => {
  const map = {
    dashboard: DashboardStats,
    pos: QuickSale,
    restock: RestockModule,
    history: SalesHistory,
    geo: GeolocationModule
  };
  return map[currentTab.value];
});

const toggleMobileMenu = () => {
  isMobileMenuOpen.value = !isMobileMenuOpen.value;
};

const closeMobileMenu = () => {
  isMobileMenuOpen.value = false;
};

const selectTab = (tabId) => {
  currentTab.value = tabId;
  closeMobileMenu();
};

const logout = () => {
  // Signing out clears the device: an unconfirmed sale would be lost.
  if (pendingSale() && !confirm(t('quickSale.pendingLogout'))) return;
  clearSession();
  router.push('/login');
};

const logoutAndCloseMenu = () => {
  closeMobileMenu();
  logout();
};
</script>

<style scoped>
.dashboard-container { 
  display: flex; 
  flex-direction: column; 
  min-height: 100svh;
  background: #FFFAFA; 
  font-family: 'ABeeZee', sans-serif; 
}

.top-navbar {
  background: #000000;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 15px 40px; 
  border-bottom: 1px solid #111111;
}

.brand-zone { 
  display: flex; 
  flex-direction: column; 
  align-items: center; 
}

.logo-top { width: 120px; height: auto; margin-bottom: 4px; }

.brand-title { 
  color: #FFFAFA; 
  font-size: 0.60rem; 
  letter-spacing: 2px; 
  font-weight: 400; 
  text-transform: uppercase;
  margin: 0;
  opacity: 0.9;
}

.mobile-menu-toggle {
  display: none;
  background: transparent;
  border: 1px solid #333;
  color: #fff;
  padding: 6px 12px;
  border-radius: 20px;
  font-size: 0.75rem;
  cursor: pointer;
}

.nav-right { display: flex; align-items: center; gap: 30px; }
.nav-menu { display: flex; gap: 24px; }

.nav-item {
  background: transparent;
  color: #888888;
  border: none;
  cursor: pointer;
  font-size: 0.85rem;
  font-weight: 500;
  transition: color 0.2s ease;
  padding: 6px 0;
  position: relative;
}

/* Effet de surbrillance sobre et pro pour l'onglet actif */
.nav-item:hover, .nav-item.active { 
  color: #ffffff; 
}

.nav-item.active::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  height: 2px;
  background: #ffffff;
}

.logout-btn { 
  background: transparent; 
  color: #fff; 
  border: 1px solid #333; 
  padding: 6px 14px; 
  border-radius: 20px; 
  font-size: 0.75rem;
  cursor: pointer; 
  transition: 0.3s;
}
.logout-btn:hover { background: #fff; color: #000; }

.lang-btn-group { display: flex; gap: 4px; }
.lang-btn { background: transparent; color: #fff; border: 1px solid #555; padding: 6px 10px; border-radius: 20px; font-size: 0.72rem; cursor: pointer; transition: 0.3s; white-space: nowrap; }
.lang-btn:hover { background: #fff; color: #000; border-color: #fff; }
.lang-btn-active { background: #fff !important; color: #000 !important; border-color: #fff !important; }

.mobile-lang-group { display: flex; gap: 8px; margin-bottom: 12px; }
.mobile-lang-btn { background: transparent; color: #c1c1c1; border: 1px solid #333; border-radius: 10px; padding: 8px 16px; font-size: 0.85rem; cursor: pointer; flex: 1; }
.mobile-lang-btn.active { color: #fff; border-color: #fff; background: #111; }

.mobile-menu-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.55);
  z-index: 40;
}

.mobile-menu-panel {
  position: fixed;
  top: 0;
  right: 0;
  width: min(86vw, 340px);
  height: 100vh;
  background: #070707;
  border-left: 1px solid #222;
  z-index: 50;
  display: flex;
  flex-direction: column;
  padding: 84px 20px 20px;
  box-shadow: -16px 0 40px rgba(0, 0, 0, 0.45);
}

.mobile-nav-menu {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.mobile-nav-item {
  text-align: left;
  background: transparent;
  color: #c1c1c1;
  border: 1px solid transparent;
  border-radius: 10px;
  padding: 12px 10px;
  font-size: 0.95rem;
  cursor: pointer;
}

.mobile-nav-item.active,
.mobile-nav-item:hover {
  color: #fff;
  border-color: #2f2f2f;
  background: #101010;
}

.mobile-logout-btn {
  margin-top: auto;
  background: transparent;
  color: #fff;
  border: 1px solid #333;
  padding: 10px 12px;
  border-radius: 10px;
  font-size: 0.9rem;
  cursor: pointer;
}

.mobile-overlay-fade-enter-active,
.mobile-overlay-fade-leave-active {
  transition: opacity 0.25s ease;
}

.mobile-overlay-fade-enter-from,
.mobile-overlay-fade-leave-to {
  opacity: 0;
}

.mobile-menu-slide-enter-active,
.mobile-menu-slide-leave-active {
  transition: transform 0.3s ease;
}

.mobile-menu-slide-enter-from,
.mobile-menu-slide-leave-to {
  transform: translateX(100%);
}

.content-area { 
  flex: 1; 
  padding: 40px; 
  overflow-y: auto; 
}

@media (max-width: 767px) {
  .desktop-nav-right {
    display: none;
  }

  .mobile-menu-toggle {
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .top-navbar {
    padding: 10px 14px;
    flex-wrap: nowrap;
  }

  .brand-zone {
    min-width: 0;
    align-items: flex-start;
  }

  .logo-top {
    width: 105px;
  }

  .brand-title {
    font-size: 0.52rem;
    letter-spacing: 0.8px;
    white-space: normal;
    line-height: 1.2;
  }

  .content-area {
    padding: 14px 12px 20px;
  }
}

@media (max-width: 900px) {
  .top-navbar {
    padding: 10px 14px;
    align-items: flex-start;
    gap: 10px;
  }

  .nav-right {
    width: 100%;
    justify-content: space-between;
    gap: 10px;
  }

  .nav-menu {
    gap: 14px;
    overflow-x: auto;
    padding-bottom: 4px;
  }

  .content-area {
    padding: 16px 12px;
  }
}


@media (max-width: 767px) {
  .desktop-nav-right {
    display: none;
  }

  .mobile-menu-toggle {
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .top-navbar {
    padding: 10px 14px;
    flex-wrap: nowrap;
  }

  .brand-zone {
    min-width: 0;
    align-items: flex-start;
  }

  .logo-top {
    width: 105px;
  }

  .brand-title {
    font-size: 0.52rem;
    letter-spacing: 0.8px;
    white-space: normal;
    line-height: 1.2;
  }

  .content-area {
    padding: 14px 12px 20px;
  }
}
</style>
