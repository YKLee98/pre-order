<template>
  <div class="dashboard">
    <el-container>
      <el-aside width="250px">
        <div class="logo">
          <h2>K-POP Manager</h2>
        </div>
        <el-menu
          :default-active="activeMenu"
          background-color="#304156"
          text-color="#bfcbd9"
          active-text-color="#409EFF"
          @select="handleMenuSelect"
        >
          <el-menu-item index="overview">
            <el-icon><DataAnalysis /></el-icon>
            <span>Overview</span>
          </el-menu-item>
          <el-menu-item index="products">
            <el-icon><ShoppingCart /></el-icon>
            <span>Products</span>
          </el-menu-item>
          <el-menu-item index="scraper">
            <el-icon><Search /></el-icon>
            <span>Scraper</span>
          </el-menu-item>
          <el-menu-item index="scheduler">
            <el-icon><Clock /></el-icon>
            <span>Scheduler</span>
          </el-menu-item>
          <el-menu-item index="settings">
            <el-icon><Setting /></el-icon>
            <span>Settings</span>
          </el-menu-item>
        </el-menu>
      </el-aside>
      
      <el-container>
        <el-header>
          <div class="header-content">
            <h3>{{ currentTitle }}</h3>
            <div class="user-info">
              <el-dropdown>
                <span class="el-dropdown-link">
                  <el-icon><User /></el-icon>
                  Admin
                  <el-icon class="el-icon--right"><ArrowDown /></el-icon>
                </span>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item @click="logout">Logout</el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
            </div>
          </div>
        </el-header>
        
        <el-main>
          <component :is="currentComponent" />
        </el-main>
      </el-container>
    </el-container>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import Overview from '@/components/Overview.vue'
import ProductManager from '@/components/ProductManager.vue'
import ScraperControl from '@/components/ScraperControl.vue'
import SchedulerManager from '@/components/SchedulerManager.vue'
import Settings from '@/components/Settings.vue'

const router = useRouter()
const authStore = useAuthStore()

const activeMenu = ref('overview')
const components = {
  overview: Overview,
  products: ProductManager,
  scraper: ScraperControl,
  scheduler: SchedulerManager,
  settings: Settings
}

const currentComponent = computed(() => components[activeMenu.value])
const currentTitle = computed(() => {
  const titles = {
    overview: 'Dashboard Overview',
    products: 'Product Management',
    scraper: 'Scraper Control',
    scheduler: 'Schedule Manager',
    settings: 'Settings'
  }
  return titles[activeMenu.value]
})

const handleMenuSelect = (index) => {
  activeMenu.value = index
}

const logout = () => {
  authStore.logout()
  router.push('/login')
}

onMounted(() => {
  if (!authStore.isAuthenticated) {
    router.push('/login')
  }
})
</script>

<style scoped>
.dashboard {
  height: 100vh;
}

.el-aside {
  background-color: #304156;
  height: 100vh;
}

.logo {
  height: 60px;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: #2b3643;
  color: white;
}

.logo h2 {
  font-size: 20px;
  font-weight: 600;
}

.el-header {
  background-color: white;
  box-shadow: 0 1px 4px rgba(0,21,41,.08);
  padding: 0 20px;
}

.header-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
  height: 100%;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 20px;
}

.el-dropdown-link {
  cursor: pointer;
  color: #409EFF;
  display: flex;
  align-items: center;
  gap: 5px;
}

.el-main {
  background-color: #f5f7fa;
}
</style>