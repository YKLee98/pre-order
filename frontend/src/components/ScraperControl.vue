<template>
  <div class="scraper-control">
    <!-- Artist Scraping Card -->
    <el-card class="mb-4">
      <template #header>
        <div class="header">
          <h3>Artist & Site Specific Scraping</h3>
          <div style="display: flex; gap: 10px; align-items: center;">
            <el-select 
              v-model="selectedArtist" 
              placeholder="Select Artist"
              clearable
              style="width: 200px"
              filterable
            >
              <el-option
                v-for="artist in artists"
                :key="artist.id"
                :label="artist.name"
                :value="artist.id"
              />
            </el-select>
            <el-select
              v-model="selectedSites"
              placeholder="Select Sites"
              multiple
              clearable
              style="width: 300px"
            >
              <el-option
                v-for="site in builtInSites"
                :key="site"
                :label="formatSiteName(site)"
                :value="site"
              />
            </el-select>
            <el-button 
              type="primary" 
              @click="scrapeArtistFromSites" 
              :loading="artistLoading"
              :disabled="!selectedArtist || selectedSites.length === 0"
            >
              <el-icon><Download /></el-icon>
              Scrape Selected
            </el-button>
            <el-button 
              type="success" 
              @click="scrapeArtistAllSites" 
              :loading="artistLoading"
              :disabled="!selectedArtist"
            >
              <el-icon><Refresh /></el-icon>
              Scrape All Sites
            </el-button>
          </div>
        </div>
      </template>
      <div style="padding: 10px; color: #666;">
        Select an artist and specific sites to scrape pre-order products, or scrape from all sites.
      </div>
    </el-card>

    <!-- Built-in Scrapers Card -->
    <el-card class="mb-4">
      <template #header>
        <div class="header">
          <h3>Built-in Scrapers</h3>
          <el-button type="success" @click="scrapeAll">
            <el-icon><Refresh /></el-icon>
            Scrape All Sites
          </el-button>
        </div>
      </template>

      <el-row :gutter="20">
        <el-col :span="8" v-for="site in builtInSites" :key="site">
          <el-card shadow="hover" class="site-card">
            <div class="site-content">
              <h4>{{ formatSiteName(site) }}</h4>
              <el-button type="primary" size="small" @click="scrapeSite(site)" :loading="loadingStates[site]">
                <el-icon><Download /></el-icon>
                Scrape Now
              </el-button>
            </div>
          </el-card>
        </el-col>
      </el-row>
    </el-card>

    <!-- Custom Scrapers Card -->
    <el-card>
      <template #header>
        <div class="header">
          <h3>Custom Scraper Configuration</h3>
          <el-button type="primary" @click="showAddDialog = true">
            <el-icon><Plus /></el-icon>
            Add New Scraper
          </el-button>
        </div>
      </template>

      <el-table :data="scraperConfigs" stripe style="width: 100%">
        <el-table-column prop="displayName" label="Site Name" />
        <el-table-column prop="baseUrl" label="Base URL" show-overflow-tooltip />
        <el-table-column prop="scraperType" label="Type" width="120">
          <template #default="scope">
            <el-tag>{{ scope.row.scraperType }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="enabled" label="Status" width="100">
          <template #default="scope">
            <el-switch 
              v-model="scope.row.enabled" 
              @change="toggleScraper(scope.row)"
            />
          </template>
        </el-table-column>
        <el-table-column prop="lastScrapedAt" label="Last Run" width="150">
          <template #default="scope">
            {{ formatDate(scope.row.lastScrapedAt) }}
          </template>
        </el-table-column>
        <el-table-column label="Success Rate" width="120">
          <template #default="scope">
            <el-progress 
              :percentage="calculateSuccessRate(scope.row)" 
              :stroke-width="6"
              :status="getProgressStatus(calculateSuccessRate(scope.row))"
            />
          </template>
        </el-table-column>
        <el-table-column label="Actions" width="200" fixed="right">
          <template #default="scope">
            <el-button size="small" @click="editConfig(scope.row)">Edit</el-button>
            <el-button size="small" type="primary" @click="testScraper(scope.row)">Test</el-button>
            <el-button size="small" type="danger" @click="deleteConfig(scope.row)">Delete</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog 
      v-model="showAddDialog" 
      :title="editingConfig ? 'Edit Scraper' : 'Add New Scraper'"
      width="70%"
    >
      <el-form :model="configForm" label-width="140px">
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="Site Name">
              <el-input v-model="configForm.siteName" placeholder="e.g., newsite" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="Display Name">
              <el-input v-model="configForm.displayName" placeholder="e.g., New K-pop Site" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="Base URL">
          <el-input v-model="configForm.baseUrl" placeholder="https://example.com" />
        </el-form-item>

        <el-form-item label="Scraper Type">
          <el-radio-group v-model="configForm.scraperType">
            <el-radio label="puppeteer">Puppeteer (JavaScript sites)</el-radio>
            <el-radio label="axios">Axios (Static HTML)</el-radio>
            <el-radio label="custom">Custom Script</el-radio>
          </el-radio-group>
        </el-form-item>

        <el-divider>CSS Selectors</el-divider>

        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="Product List">
              <el-input v-model="configForm.selectors.productList" placeholder=".product-item" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="Title">
              <el-input v-model="configForm.selectors.title" placeholder=".product-title" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="Price">
              <el-input v-model="configForm.selectors.price" placeholder=".price" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="Image">
              <el-input v-model="configForm.selectors.image" placeholder="img" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="Link">
              <el-input v-model="configForm.selectors.link" placeholder="a" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="Badge">
              <el-input v-model="configForm.selectors.badge" placeholder=".badge" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-divider>Search Paths</el-divider>

        <div v-for="(path, index) in configForm.searchPaths" :key="index" class="search-path">
          <el-row :gutter="20">
            <el-col :span="10">
              <el-input v-model="path.path" placeholder="/collections/pre-order" />
            </el-col>
            <el-col :span="8">
              <el-input v-model="path.category" placeholder="Category" />
            </el-col>
            <el-col :span="4">
              <el-checkbox v-model="path.isPreOrder">Pre-order</el-checkbox>
            </el-col>
            <el-col :span="2">
              <el-button type="danger" size="small" @click="removeSearchPath(index)">
                <el-icon><Delete /></el-icon>
              </el-button>
            </el-col>
          </el-row>
        </div>

        <el-button type="primary" size="small" @click="addSearchPath">Add Search Path</el-button>

        <el-divider>Data Transform</el-divider>

        <el-row :gutter="20">
          <el-col :span="8">
            <el-form-item label="Price Multiplier">
              <el-input-number v-model="configForm.dataTransform.priceMultiplier" :min="0.001" :step="0.1" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="Currency">
              <el-select v-model="configForm.dataTransform.priceCurrency">
                <el-option label="USD" value="USD" />
                <el-option label="KRW" value="KRW" />
                <el-option label="JPY" value="JPY" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="Priority">
              <el-input-number v-model="configForm.priority" :min="0" :max="100" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="Notes">
          <el-input v-model="configForm.notes" type="textarea" rows="3" />
        </el-form-item>

        <el-form-item label="Custom Script" v-if="configForm.scraperType === 'custom'">
          <el-input v-model="configForm.customScript" type="textarea" rows="10" placeholder="JavaScript code..." />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="cancelEdit">Cancel</el-button>
        <el-button type="warning" @click="validateSelectors">Validate</el-button>
        <el-button type="primary" @click="saveConfig">Save</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted, reactive } from 'vue'
import axios from 'axios'
import { ElMessage, ElMessageBox, ElLoading } from 'element-plus'
import { Download, Refresh, Plus, Delete } from '@element-plus/icons-vue'
import dayjs from 'dayjs'
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()
const scraperConfigs = ref([])
const showAddDialog = ref(false)
const editingConfig = ref(null)
const builtInSites = ref(['weverse', 'daiso', 'oliveyoung', 'ktown4u', 'fanzapp', 'smtown'])
const loadingStates = reactive({})
const selectedArtist = ref(null)
const selectedSites = ref([])
const artistLoading = ref(false)
const artists = ref([])

const configForm = ref({
  siteName: '',
  displayName: '',
  baseUrl: '',
  scraperType: 'puppeteer',
  enabled: true,
  selectors: {
    productList: '',
    title: '',
    price: '',
    image: '',
    link: '',
    badge: ''
  },
  searchPaths: [
    { path: '', category: '', isPreOrder: true }
  ],
  dataTransform: {
    priceMultiplier: 1,
    priceCurrency: 'USD'
  },
  priority: 0,
  notes: '',
  customScript: ''
})

const formatDate = (date) => {
  return date ? dayjs(date).format('YYYY-MM-DD HH:mm') : 'Never'
}

const calculateSuccessRate = (config) => {
  const total = config.successCount + config.errorCount
  return total > 0 ? Math.round((config.successCount / total) * 100) : 0
}

const getProgressStatus = (percentage) => {
  if (percentage >= 80) return 'success'
  if (percentage >= 50) return 'warning'
  return 'exception'
}

const fetchConfigs = async () => {
  try {
    const response = await axios.get('/api/scraper/configs')
    if (response.data.success) {
      scraperConfigs.value = response.data.configs
    }
  } catch (error) {
    ElMessage.error('Failed to load scraper configurations')
  }
}

const fetchArtists = async () => {
  try {
    // Ensure auth header is set
    if (authStore.token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${authStore.token}`
    }
    
    const response = await axios.get('/api/scraper/supported-artists')
    if (response.data.success) {
      artists.value = response.data.artists
      console.log('Loaded artists:', artists.value)
    }
  } catch (error) {
    console.error('Failed to load artists:', error)
    ElMessage.error('Failed to load artist list')
  }
}

const toggleScraper = async (config) => {
  try {
    await axios.put(`/api/scraper/configs/${config._id}`, {
      enabled: config.enabled
    })
    ElMessage.success(`${config.displayName} ${config.enabled ? 'enabled' : 'disabled'}`)
  } catch (error) {
    config.enabled = !config.enabled
    ElMessage.error('Failed to update scraper status')
  }
}

const editConfig = (config) => {
  editingConfig.value = config
  configForm.value = { ...config }
  showAddDialog.value = true
}

const testScraper = async (config) => {
  ElMessage.info(`Testing ${config.displayName}...`)
  try {
    const response = await axios.post(`/api/scraper/test/${config.siteName}`)
    if (response.data.success) {
      ElMessage.success(`Test successful! Found ${response.data.sampleCount} products`)
    } else {
      ElMessage.warning(`Test failed: ${response.data.error}`)
    }
  } catch (error) {
    ElMessage.error('Test failed')
  }
}

const deleteConfig = async (config) => {
  try {
    await ElMessageBox.confirm(
      `Delete scraper configuration for ${config.displayName}?`,
      'Warning',
      {
        confirmButtonText: 'Delete',
        cancelButtonText: 'Cancel',
        type: 'warning'
      }
    )
    
    await axios.delete(`/api/scraper/configs/${config._id}`)
    ElMessage.success('Configuration deleted')
    await fetchConfigs()
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error('Failed to delete configuration')
    }
  }
}

const addSearchPath = () => {
  configForm.value.searchPaths.push({ path: '', category: '', isPreOrder: true })
}

const removeSearchPath = (index) => {
  configForm.value.searchPaths.splice(index, 1)
}

const validateSelectors = async () => {
  if (!configForm.value.baseUrl) {
    ElMessage.warning('Please enter a base URL')
    return
  }
  
  ElMessage.info('Validating selectors...')
  try {
    const response = await axios.post('/api/scraper/validate-selectors', {
      url: configForm.value.baseUrl + (configForm.value.searchPaths[0]?.path || ''),
      selectors: configForm.value.selectors,
      scraperType: configForm.value.scraperType
    })
    
    if (response.data.valid) {
      ElMessage.success(`Validation successful! Found ${response.data.sampleCount} products`)
    } else {
      ElMessage.warning('No products found with these selectors')
    }
  } catch (error) {
    ElMessage.error('Validation failed')
  }
}

const saveConfig = async () => {
  try {
    if (editingConfig.value) {
      await axios.put(`/api/scraper/configs/${editingConfig.value._id}`, configForm.value)
      ElMessage.success('Configuration updated')
    } else {
      await axios.post('/api/scraper/configs', configForm.value)
      ElMessage.success('Configuration created')
    }
    
    showAddDialog.value = false
    await fetchConfigs()
    resetForm()
  } catch (error) {
    ElMessage.error('Failed to save configuration')
  }
}

const cancelEdit = () => {
  showAddDialog.value = false
  resetForm()
}

const resetForm = () => {
  editingConfig.value = null
  configForm.value = {
    siteName: '',
    displayName: '',
    baseUrl: '',
    scraperType: 'puppeteer',
    enabled: true,
    selectors: {
      productList: '',
      title: '',
      price: '',
      image: '',
      link: '',
      badge: ''
    },
    searchPaths: [
      { path: '', category: '', isPreOrder: true }
    ],
    dataTransform: {
      priceMultiplier: 1,
      priceCurrency: 'USD'
    },
    priority: 0,
    notes: '',
    customScript: ''
  }
}

const formatSiteName = (site) => {
  const names = {
    'weverse': 'Weverse Shop',
    'daiso': 'Daiso',
    'oliveyoung': 'Olive Young',
    'ktown4u': 'Ktown4u',
    'fanzapp': 'Fanz App',
    'smtown': 'SM Town'
  }
  return names[site] || site
}

const scrapeSite = async (site) => {
  loadingStates[site] = true
  const loading = ElLoading.service({
    lock: true,
    text: `Scraping ${formatSiteName(site)}...`,
    background: 'rgba(0, 0, 0, 0.7)'
  })
  
  try {
    const response = await axios.post('/api/scraper/scrape', {
      sites: [site]
    })
    
    if (response.data.success) {
      const result = response.data.results.success[0]
      if (result) {
        ElMessage.success(`${formatSiteName(site)}: Found ${result.totalProducts} products (${result.savedCount} new, ${result.updatedCount} updated)`)
      } else {
        ElMessage.warning(`${formatSiteName(site)}: No products found`)
      }
    } else {
      ElMessage.error(`Failed to scrape ${formatSiteName(site)}`)
    }
  } catch (error) {
    ElMessage.error(`Error scraping ${formatSiteName(site)}: ${error.message}`)
  } finally {
    loadingStates[site] = false
    loading.close()
  }
}

const scrapeArtistFromSites = async () => {
  if (!selectedArtist.value || selectedSites.value.length === 0) {
    ElMessage.warning('Please select an artist and at least one site')
    return
  }
  
  artistLoading.value = true
  const loading = ElLoading.service({
    lock: true,
    text: `Scraping ${selectedArtist.value} products from selected sites...`,
    background: 'rgba(0, 0, 0, 0.7)'
  })
  
  try {
    const response = await axios.post('/api/scraper/scrape', {
      artist: selectedArtist.value,
      sites: selectedSites.value
    })
    
    if (response.data.success) {
      const results = response.data.results
      ElMessage.success({
        message: `Found ${results.totalProducts || 0} products for ${selectedArtist.value}`,
        duration: 5000
      })
    }
  } catch (error) {
    ElMessage.error(`Failed to scrape ${selectedArtist.value} products`)
  } finally {
    artistLoading.value = false
    loading.close()
  }
}

const scrapeArtistAllSites = async () => {
  if (!selectedArtist.value) {
    ElMessage.warning('Please select an artist')
    return
  }
  
  artistLoading.value = true
  const loading = ElLoading.service({
    lock: true,
    text: `Scraping ${selectedArtist.value} products from all sites...`,
    background: 'rgba(0, 0, 0, 0.7)'
  })
  
  try {
    const response = await axios.post('/api/scraper/scrape', {
      artist: selectedArtist.value,
      sites: builtInSites.value
    })
    
    if (response.data.success) {
      const results = response.data.results
      ElMessage.success({
        message: `Found ${results.totalProducts || 0} products for ${selectedArtist.value} from all sites`,
        duration: 5000
      })
    }
  } catch (error) {
    ElMessage.error(`Failed to scrape ${selectedArtist.value} products`)
  } finally {
    artistLoading.value = false
    loading.close()
  }
}

const scrapeAll = async () => {
  const loading = ElLoading.service({
    lock: true,
    text: 'Scraping all sites...',
    background: 'rgba(0, 0, 0, 0.7)'
  })
  
  try {
    const response = await axios.post('/api/scraper/scrape', {
      sites: builtInSites.value
    })
    
    if (response.data.success) {
      const { success, failed, totalProducts } = response.data.results
      
      let message = `Total products found: ${totalProducts}\n\n`
      
      success.forEach(result => {
        message += `${formatSiteName(result.site)}: ${result.totalProducts} products\n`
      })
      
      if (failed.length > 0) {
        message += '\nFailed sites:\n'
        failed.forEach(f => {
          message += `${f.site}: ${f.error}\n`
        })
      }
      
      ElMessage.success({
        message,
        duration: 5000,
        showClose: true
      })
    }
  } catch (error) {
    ElMessage.error('Failed to scrape sites')
  } finally {
    loading.close()
  }
}

onMounted(() => {
  fetchConfigs()
  fetchArtists()
})
</script>

<style scoped>
.scraper-control {
  padding: 20px;
}

.mb-4 {
  margin-bottom: 20px;
}

.site-card {
  margin-bottom: 20px;
  text-align: center;
}

.site-content {
  padding: 10px;
}

.site-content h4 {
  margin-bottom: 15px;
  color: #303133;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.search-path {
  margin-bottom: 10px;
}
</style>