<template>
  <div class="overview">
    <el-row :gutter="20">
      <el-col :span="6">
        <el-card class="stat-card">
          <el-statistic title="Total Products" :value="stats.totalProducts">
            <template #prefix>
              <el-icon><ShoppingCart /></el-icon>
            </template>
          </el-statistic>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card class="stat-card">
          <el-statistic title="Pending Approval" :value="stats.pendingApproval">
            <template #prefix>
              <el-icon><Clock /></el-icon>
            </template>
          </el-statistic>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card class="stat-card">
          <el-statistic title="Active Products" :value="stats.activeProducts">
            <template #prefix>
              <el-icon><Check /></el-icon>
            </template>
          </el-statistic>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card class="stat-card">
          <el-statistic title="Today's Scraped" :value="stats.todayScraped">
            <template #prefix>
              <el-icon><Download /></el-icon>
            </template>
          </el-statistic>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="20" style="margin-top: 20px">
      <el-col :span="12">
        <el-card>
          <template #header>
            <div class="card-header">
              <span>Recent Products</span>
              <el-button type="primary" size="small" @click="viewAllProducts">View All</el-button>
            </div>
          </template>
          <el-table :data="recentProducts" stripe style="width: 100%">
            <el-table-column prop="title" label="Title" show-overflow-tooltip />
            <el-table-column prop="groupName" label="Group" width="100" />
            <el-table-column prop="status" label="Status" width="100">
              <template #default="scope">
                <el-tag :type="getStatusType(scope.row.status)" size="small">
                  {{ scope.row.status }}
                </el-tag>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>
      <el-col :span="12">
        <el-card>
          <template #header>
            <div class="card-header">
              <span>Scraper Status</span>
              <el-button type="success" size="small" @click="runScraper">Run Now</el-button>
            </div>
          </template>
          <el-table :data="scraperStatus" stripe style="width: 100%">
            <el-table-column prop="displayName" label="Site" />
            <el-table-column prop="lastScrapedAt" label="Last Run" width="150">
              <template #default="scope">
                {{ formatDate(scope.row.lastScrapedAt) }}
              </template>
            </el-table-column>
            <el-table-column prop="successRate" label="Success Rate" width="120">
              <template #default="scope">
                <el-progress :percentage="parseFloat(scope.row.successRate)" :stroke-width="6" />
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="20" style="margin-top: 20px">
      <el-col :span="24">
        <el-card>
          <template #header>
            <span>Quick Actions</span>
          </template>
          <div class="quick-actions">
            <el-button type="primary" @click="scrapeAll">
              <el-icon><Download /></el-icon>
              Scrape All Sites
            </el-button>
            <el-button type="success" @click="approveAll">
              <el-icon><Check /></el-icon>
              Approve Pending
            </el-button>
            <el-button type="warning" @click="syncShopify">
              <el-icon><Refresh /></el-icon>
              Sync with Shopify
            </el-button>
            <el-button type="info" @click="exportData">
              <el-icon><Upload /></el-icon>
              Export Data
            </el-button>
          </div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import axios from 'axios'
import { ElMessage } from 'element-plus'
import dayjs from 'dayjs'

const stats = ref({
  totalProducts: 0,
  pendingApproval: 0,
  activeProducts: 0,
  todayScraped: 0
})

const recentProducts = ref([])
const scraperStatus = ref([])

const getStatusType = (status) => {
  const types = {
    pending: 'warning',
    draft: 'info',
    active: 'success'
  }
  return types[status] || 'info'
}

const formatDate = (date) => {
  return date ? dayjs(date).format('MM/DD HH:mm') : 'Never'
}

const fetchStats = async () => {
  try {
    const [productsRes, scraperRes] = await Promise.all([
      axios.get('/api/products?limit=5'),
      axios.get('/api/scraper/status')
    ])
    
    if (productsRes.data.success) {
      stats.value.totalProducts = productsRes.data.total
      recentProducts.value = productsRes.data.products
    }
    
    if (scraperRes.data.success) {
      scraperStatus.value = scraperRes.data.status
    }
    
    const pendingRes = await axios.get('/api/products?status=pending&approved=false')
    stats.value.pendingApproval = pendingRes.data.total || 0
    
    const activeRes = await axios.get('/api/products?status=active')
    stats.value.activeProducts = activeRes.data.total || 0
    
  } catch (error) {
    console.error('Error fetching stats:', error)
  }
}

const viewAllProducts = () => {
  ElMessage.info('Navigate to Products section')
}

const runScraper = async () => {
  ElMessage.info('Starting scraper...')
  try {
    const response = await axios.post('/api/scraper/scrape')
    if (response.data.success) {
      ElMessage.success('Scraping completed successfully')
      await fetchStats()
    }
  } catch (error) {
    ElMessage.error('Scraping failed')
  }
}

const scrapeAll = () => runScraper()

const approveAll = async () => {
  ElMessage.warning('This feature requires confirmation')
}

const syncShopify = async () => {
  ElMessage.info('Syncing with Shopify...')
}

const exportData = () => {
  ElMessage.info('Export feature coming soon')
}

onMounted(() => {
  fetchStats()
})
</script>

<style scoped>
.overview {
  padding: 20px;
}

.stat-card {
  text-align: center;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.quick-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}
</style>