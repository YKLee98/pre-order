<template>
  <div class="scheduler-manager">
    <el-card>
      <template #header>
        <h3>Schedule Manager</h3>
      </template>

      <el-tabs v-model="activeTab">
        <el-tab-pane label="Active Schedules" name="active">
          <el-table :data="schedules" stripe style="width: 100%">
            <el-table-column prop="name" label="Schedule Name" />
            <el-table-column prop="expression" label="Cron Expression" />
            <el-table-column prop="nextRun" label="Next Run" />
            <el-table-column prop="status" label="Status" width="100">
              <template #default="scope">
                <el-tag :type="scope.row.running ? 'success' : 'info'">
                  {{ scope.row.running ? 'Running' : 'Paused' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="Actions" width="250">
              <template #default="scope">
                <el-button 
                  size="small" 
                  :type="scope.row.running ? 'warning' : 'success'"
                  @click="toggleSchedule(scope.row)"
                >
                  {{ scope.row.running ? 'Pause' : 'Resume' }}
                </el-button>
                <el-button size="small" type="primary" @click="triggerSchedule(scope.row)">
                  Run Now
                </el-button>
                <el-button size="small" type="danger" @click="deleteSchedule(scope.row)">
                  Delete
                </el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <el-tab-pane label="Add Schedule" name="add">
          <el-form :model="scheduleForm" label-width="150px">
            <el-form-item label="Schedule Name">
              <el-input v-model="scheduleForm.name" placeholder="e.g., daily-cleanup" />
            </el-form-item>

            <el-form-item label="Schedule Type">
              <el-select v-model="scheduleForm.type" @change="handleTypeChange">
                <el-option label="Simple Interval" value="simple" />
                <el-option label="Custom Cron" value="cron" />
              </el-select>
            </el-form-item>

            <el-form-item label="Interval" v-if="scheduleForm.type === 'simple'">
              <el-row :gutter="10">
                <el-col :span="12">
                  <el-input-number v-model="scheduleForm.interval.value" :min="1" />
                </el-col>
                <el-col :span="12">
                  <el-select v-model="scheduleForm.interval.unit">
                    <el-option label="Minutes" value="minutes" />
                    <el-option label="Hours" value="hours" />
                    <el-option label="Days" value="days" />
                  </el-select>
                </el-col>
              </el-row>
            </el-form-item>

            <el-form-item label="Cron Expression" v-if="scheduleForm.type === 'cron'">
              <el-input v-model="scheduleForm.cronExpression" placeholder="*/5 * * * *" />
              <el-text type="info" size="small">
                Format: minute hour day month weekday
              </el-text>
            </el-form-item>

            <el-form-item label="Action Type">
              <el-select v-model="scheduleForm.action.type">
                <el-option label="Scrape Site" value="scrape" />
                <el-option label="Status Update" value="status_update" />
                <el-option label="Cleanup Old Products" value="cleanup" />
              </el-select>
            </el-form-item>

            <el-form-item label="Target Site" v-if="scheduleForm.action.type === 'scrape'">
              <el-select v-model="scheduleForm.action.site">
                <el-option v-for="site in availableSites" :key="site" :label="site" :value="site" />
              </el-select>
            </el-form-item>

            <el-form-item label="Status Change" v-if="scheduleForm.action.type === 'status_update'">
              <el-row :gutter="10">
                <el-col :span="11">
                  <el-select v-model="scheduleForm.action.fromStatus" placeholder="From">
                    <el-option label="Pending" value="pending" />
                    <el-option label="Draft" value="draft" />
                    <el-option label="Active" value="active" />
                  </el-select>
                </el-col>
                <el-col :span="2" style="text-align: center">→</el-col>
                <el-col :span="11">
                  <el-select v-model="scheduleForm.action.toStatus" placeholder="To">
                    <el-option label="Draft" value="draft" />
                    <el-option label="Active" value="active" />
                    <el-option label="Archived" value="archived" />
                  </el-select>
                </el-col>
              </el-row>
            </el-form-item>

            <el-form-item label="Days Old" v-if="scheduleForm.action.type === 'cleanup'">
              <el-input-number v-model="scheduleForm.action.days" :min="1" :max="365" />
            </el-form-item>

            <el-form-item>
              <el-button type="primary" @click="createSchedule">Create Schedule</el-button>
              <el-button @click="resetForm">Reset</el-button>
            </el-form-item>
          </el-form>
        </el-tab-pane>
      </el-tabs>
    </el-card>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import axios from 'axios'
import { ElMessage, ElMessageBox } from 'element-plus'

const activeTab = ref('active')
const schedules = ref([])
const availableSites = ref(['weverse', 'daiso', 'oliveyoung', 'ktown4u', 'fanzapp', 'smtown'])

const scheduleForm = ref({
  name: '',
  type: 'simple',
  interval: {
    value: 60,
    unit: 'minutes'
  },
  cronExpression: '',
  action: {
    type: 'scrape',
    site: 'weverse',
    fromStatus: 'pending',
    toStatus: 'active',
    days: 30
  }
})

const fetchSchedules = async () => {
  try {
    const response = await axios.get('/api/scheduler/status')
    if (response.data.success) {
      schedules.value = Object.entries(response.data.status).map(([name, info]) => ({
        name,
        ...info,
        expression: getCronExpression(name)
      }))
    }
  } catch (error) {
    ElMessage.error('Failed to fetch schedules')
  }
}

const getCronExpression = (name) => {
  const expressions = {
    scraping: 'Every 60 minutes',
    statusUpdates: 'Every 5 minutes',
    cleanup: 'Daily at midnight'
  }
  return expressions[name] || 'Custom'
}

const handleTypeChange = () => {
  if (scheduleForm.value.type === 'simple') {
    updateCronExpression()
  }
}

const updateCronExpression = () => {
  const { value, unit } = scheduleForm.value.interval
  
  switch(unit) {
    case 'minutes':
      scheduleForm.value.cronExpression = `*/${value} * * * *`
      break
    case 'hours':
      scheduleForm.value.cronExpression = `0 */${value} * * *`
      break
    case 'days':
      scheduleForm.value.cronExpression = `0 0 */${value} * *`
      break
  }
}

const createSchedule = async () => {
  if (!scheduleForm.value.name) {
    ElMessage.warning('Please enter a schedule name')
    return
  }
  
  if (scheduleForm.value.type === 'simple') {
    updateCronExpression()
  }
  
  try {
    const response = await axios.post('/api/scheduler/add', {
      name: scheduleForm.value.name,
      cronExpression: scheduleForm.value.cronExpression,
      action: scheduleForm.value.action
    })
    
    if (response.data.success) {
      ElMessage.success('Schedule created successfully')
      await fetchSchedules()
      resetForm()
      activeTab.value = 'active'
    }
  } catch (error) {
    ElMessage.error('Failed to create schedule')
  }
}

const toggleSchedule = async (schedule) => {
  const action = schedule.running ? 'pause' : 'resume'
  
  try {
    const response = await axios.post(`/api/scheduler/${action}/${schedule.name}`)
    if (response.data.success) {
      ElMessage.success(`Schedule ${action}d successfully`)
      await fetchSchedules()
    }
  } catch (error) {
    ElMessage.error(`Failed to ${action} schedule`)
  }
}

const triggerSchedule = async (schedule) => {
  ElMessage.info(`Triggering ${schedule.name}...`)
  
  try {
    const response = await axios.post(`/api/scheduler/trigger/${schedule.name}`)
    if (response.data.success) {
      ElMessage.success('Schedule triggered successfully')
    }
  } catch (error) {
    ElMessage.error('Failed to trigger schedule')
  }
}

const deleteSchedule = async (schedule) => {
  try {
    await ElMessageBox.confirm(
      `Delete schedule "${schedule.name}"?`,
      'Warning',
      {
        confirmButtonText: 'Delete',
        cancelButtonText: 'Cancel',
        type: 'warning'
      }
    )
    
    const response = await axios.delete(`/api/scheduler/remove/${schedule.name}`)
    if (response.data.success) {
      ElMessage.success('Schedule deleted')
      await fetchSchedules()
    }
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error('Failed to delete schedule')
    }
  }
}

const resetForm = () => {
  scheduleForm.value = {
    name: '',
    type: 'simple',
    interval: {
      value: 60,
      unit: 'minutes'
    },
    cronExpression: '',
    action: {
      type: 'scrape',
      site: 'weverse',
      fromStatus: 'pending',
      toStatus: 'active',
      days: 30
    }
  }
}

onMounted(() => {
  fetchSchedules()
})
</script>

<style scoped>
.scheduler-manager {
  padding: 20px;
}
</style>