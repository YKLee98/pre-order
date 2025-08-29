<template>
  <div class="settings">
    <el-tabs v-model="activeTab">
      <el-tab-pane label="General Settings" name="general">
        <el-card>
          <el-form :model="settings" label-width="200px">
            <el-form-item label="Auto Approve Products">
              <el-switch v-model="settings.autoApprove" />
              <el-text type="info" size="small" style="margin-left: 10px">
                Automatically approve scraped products
              </el-text>
            </el-form-item>

            <el-form-item label="Default Product Status">
              <el-select v-model="settings.defaultStatus">
                <el-option label="Draft" value="draft" />
                <el-option label="Active" value="active" />
              </el-select>
            </el-form-item>

            <el-form-item label="Scraping Interval">
              <el-input-number v-model="settings.scrapeInterval" :min="15" :max="1440" />
              <el-text type="info" size="small" style="margin-left: 10px">minutes</el-text>
            </el-form-item>

            <el-form-item label="Headless Browser">
              <el-switch v-model="settings.headlessBrowser" />
              <el-text type="info" size="small" style="margin-left: 10px">
                Run browser in headless mode
              </el-text>
            </el-form-item>

            <el-form-item label="Notification Email">
              <el-input v-model="settings.notificationEmail" placeholder="admin@example.com" />
            </el-form-item>

            <el-form-item>
              <el-button type="primary" @click="saveGeneralSettings">Save Settings</el-button>
            </el-form-item>
          </el-form>
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="User Management" name="users">
        <el-card>
          <template #header>
            <div class="header">
              <span>Users</span>
              <el-button type="primary" size="small" @click="showAddUserDialog = true">
                Add User
              </el-button>
            </div>
          </template>

          <el-table :data="users" stripe style="width: 100%">
            <el-table-column prop="username" label="Username" />
            <el-table-column prop="role" label="Role" width="120">
              <template #default="scope">
                <el-tag :type="scope.row.role === 'admin' ? 'danger' : 'info'">
                  {{ scope.row.role }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="lastLogin" label="Last Login" width="180">
              <template #default="scope">
                {{ formatDate(scope.row.lastLogin) }}
              </template>
            </el-table-column>
            <el-table-column label="Actions" width="150">
              <template #default="scope">
                <el-button size="small" type="danger" @click="deleteUser(scope.row)" 
                  :disabled="scope.row.username === 'admin'">
                  Delete
                </el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="Change Password" name="password">
        <el-card>
          <el-form :model="passwordForm" label-width="200px">
            <el-form-item label="Current Password">
              <el-input v-model="passwordForm.currentPassword" type="password" show-password />
            </el-form-item>

            <el-form-item label="New Password">
              <el-input v-model="passwordForm.newPassword" type="password" show-password />
            </el-form-item>

            <el-form-item label="Confirm New Password">
              <el-input v-model="passwordForm.confirmPassword" type="password" show-password />
            </el-form-item>

            <el-form-item>
              <el-button type="primary" @click="changePassword">Change Password</el-button>
            </el-form-item>
          </el-form>
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="Scraper Control" name="scraper">
        <ScraperControl />
      </el-tab-pane>

      <el-tab-pane label="System Info" name="system">
        <el-card>
          <el-descriptions :column="2" border>
            <el-descriptions-item label="Version">1.0.0</el-descriptions-item>
            <el-descriptions-item label="Environment">{{ systemInfo.environment }}</el-descriptions-item>
            <el-descriptions-item label="Database">MongoDB</el-descriptions-item>
            <el-descriptions-item label="Node Version">{{ systemInfo.nodeVersion }}</el-descriptions-item>
            <el-descriptions-item label="Total Products">{{ systemInfo.totalProducts }}</el-descriptions-item>
            <el-descriptions-item label="Active Scrapers">{{ systemInfo.activeScrapers }}</el-descriptions-item>
            <el-descriptions-item label="Last Scrape">{{ formatDate(systemInfo.lastScrape) }}</el-descriptions-item>
            <el-descriptions-item label="System Uptime">{{ systemInfo.uptime }}</el-descriptions-item>
          </el-descriptions>
        </el-card>
      </el-tab-pane>
    </el-tabs>

    <el-dialog v-model="showAddUserDialog" title="Add User" width="500px">
      <el-form :model="userForm" label-width="120px">
        <el-form-item label="Username">
          <el-input v-model="userForm.username" />
        </el-form-item>
        <el-form-item label="Password">
          <el-input v-model="userForm.password" type="password" show-password />
        </el-form-item>
        <el-form-item label="Role">
          <el-select v-model="userForm.role">
            <el-option label="Admin" value="admin" />
            <el-option label="Moderator" value="moderator" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showAddUserDialog = false">Cancel</el-button>
        <el-button type="primary" @click="addUser">Add</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import axios from 'axios'
import { ElMessage, ElMessageBox } from 'element-plus'
import dayjs from 'dayjs'
import ScraperControl from './ScraperControl.vue'

const activeTab = ref('general')
const showAddUserDialog = ref(false)

const settings = ref({
  autoApprove: false,
  defaultStatus: 'draft',
  scrapeInterval: 60,
  headlessBrowser: true,
  notificationEmail: ''
})

const passwordForm = ref({
  currentPassword: '',
  newPassword: '',
  confirmPassword: ''
})

const userForm = ref({
  username: '',
  password: '',
  role: 'moderator'
})

const users = ref([])

const systemInfo = ref({
  environment: 'Production',
  nodeVersion: 'v18.0.0',
  totalProducts: 0,
  activeScrapers: 0,
  lastScrape: null,
  uptime: '0 days'
})

const formatDate = (date) => {
  return date ? dayjs(date).format('YYYY-MM-DD HH:mm:ss') : 'Never'
}

const saveGeneralSettings = async () => {
  ElMessage.success('Settings saved successfully')
}

const changePassword = async () => {
  if (passwordForm.value.newPassword !== passwordForm.value.confirmPassword) {
    ElMessage.error('Passwords do not match')
    return
  }
  
  try {
    const response = await axios.post('/api/auth/change-password', {
      username: 'admin',
      currentPassword: passwordForm.value.currentPassword,
      newPassword: passwordForm.value.newPassword
    })
    
    if (response.data.success) {
      ElMessage.success('Password changed successfully')
      passwordForm.value = {
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
      }
    }
  } catch (error) {
    ElMessage.error(error.response?.data?.error || 'Failed to change password')
  }
}

const addUser = async () => {
  try {
    const response = await axios.post('/api/auth/register', userForm.value)
    if (response.data.success) {
      ElMessage.success('User added successfully')
      showAddUserDialog.value = false
      userForm.value = { username: '', password: '', role: 'moderator' }
    }
  } catch (error) {
    ElMessage.error(error.response?.data?.error || 'Failed to add user')
  }
}

const deleteUser = async (user) => {
  try {
    await ElMessageBox.confirm(
      `Delete user "${user.username}"?`,
      'Warning',
      {
        confirmButtonText: 'Delete',
        cancelButtonText: 'Cancel',
        type: 'warning'
      }
    )
    
    ElMessage.success('User deleted')
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error('Failed to delete user')
    }
  }
}

onMounted(() => {
  // Fetch settings and system info
})
</script>

<style scoped>
.settings {
  padding: 20px;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
</style>