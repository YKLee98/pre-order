<template>
  <div class="product-manager">
    <el-card>
      <div class="header">
        <h3>Product Management</h3>
        <div class="actions">
          <el-button type="primary" @click="handleScrapeNew">
            <el-icon><Download /></el-icon>
            Scrape New Products
          </el-button>
          <el-button type="success" @click="handleBulkApprove" :disabled="!selectedProducts.length">
            <el-icon><Check /></el-icon>
            Approve Selected
          </el-button>
          <el-button type="danger" @click="handleBulkDelete" :disabled="!selectedProducts.length">
            <el-icon><Delete /></el-icon>
            Delete Selected
          </el-button>
        </div>
      </div>

      <el-tabs v-model="activeTab" @tab-change="handleTabChange">
        <el-tab-pane label="Pending Review" name="pending">
          <el-badge :value="pendingCount" class="badge" />
        </el-tab-pane>
        <el-tab-pane label="Draft" name="draft" />
        <el-tab-pane label="Active" name="active" />
        <el-tab-pane label="Scheduled" name="scheduled" />
      </el-tabs>

      <el-table 
        :data="filteredProducts" 
        @selection-change="handleSelectionChange"
        stripe
        style="width: 100%"
      >
        <el-table-column type="selection" width="55" />
        <el-table-column label="Image" width="100">
          <template #default="scope">
            <el-image 
              :src="scope.row.images[0]" 
              fit="cover"
              style="width: 80px; height: 80px"
              :preview-src-list="scope.row.images"
              preview-teleported
            />
          </template>
        </el-table-column>
        <el-table-column prop="title" label="Title" min-width="200" show-overflow-tooltip />
        <el-table-column prop="groupName" label="Group" width="120" />
        <el-table-column prop="productType" label="Type" width="100">
          <template #default="scope">
            <el-tag :type="scope.row.productType === 'Album' ? 'primary' : 'success'">
              {{ scope.row.productType }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="price" label="Price" width="100">
          <template #default="scope">
            ${{ scope.row.price || '0.00' }}
          </template>
        </el-table-column>
        <el-table-column prop="preOrderDate" label="Pre-order Date" width="150">
          <template #default="scope">
            {{ formatDate(scope.row.preOrderDate) }}
          </template>
        </el-table-column>
        <el-table-column prop="status" label="Status" width="120">
          <template #default="scope">
            <el-tag :type="getStatusType(scope.row.status)">
              {{ scope.row.status }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="Actions" width="200" fixed="right">
          <template #default="scope">
            <el-button size="small" @click="handleEdit(scope.row)">Edit</el-button>
            <el-button size="small" type="primary" @click="handlePreview(scope.row)">Preview</el-button>
            <el-button 
              size="small" 
              :type="scope.row.approved ? 'info' : 'success'"
              @click="handleApprove(scope.row)"
            >
              {{ scope.row.approved ? 'Approved' : 'Approve' }}
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-pagination
        v-model:current-page="currentPage"
        v-model:page-size="pageSize"
        :page-sizes="[10, 20, 50, 100]"
        :total="totalProducts"
        layout="total, sizes, prev, pager, next, jumper"
        @size-change="handleSizeChange"
        @current-change="handlePageChange"
      />
    </el-card>

    <el-dialog v-model="editDialogVisible" title="Edit Product" width="70%">
      <el-form :model="editForm" label-width="120px">
        <el-form-item label="Title">
          <el-input v-model="editForm.title" />
        </el-form-item>
        <el-form-item label="Group Name">
          <el-input v-model="editForm.groupName" />
        </el-form-item>
        <el-form-item label="Event Name">
          <el-input v-model="editForm.eventName" />
        </el-form-item>
        <el-form-item label="Product Type">
          <el-radio-group v-model="editForm.productType">
            <el-radio label="MD">MD</el-radio>
            <el-radio label="Album">Album</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="Description">
          <el-input v-model="editForm.description" type="textarea" rows="5" />
        </el-form-item>
        <el-form-item label="Price">
          <el-input-number v-model="editForm.price" :min="0" :step="0.01" />
        </el-form-item>
        <el-form-item label="Compare Price">
          <el-input-number v-model="editForm.comparePrice" :min="0" :step="0.01" />
        </el-form-item>
        <el-form-item label="Pre-order Date">
          <el-date-picker v-model="editForm.preOrderDate" type="date" />
        </el-form-item>
        <el-form-item label="Shipment Date">
          <el-date-picker v-model="editForm.shipmentDate" type="date" />
        </el-form-item>
        <el-form-item label="Status">
          <el-select v-model="editForm.status">
            <el-option label="Pending" value="pending" />
            <el-option label="Draft" value="draft" />
            <el-option label="Active" value="active" />
          </el-select>
        </el-form-item>
        <el-form-item label="Schedule Activation">
          <el-switch v-model="editForm.scheduleActivation" />
        </el-form-item>
        <el-form-item label="Activation Date" v-if="editForm.scheduleActivation">
          <el-date-picker v-model="editForm.scheduledActivation.date" type="datetime" />
        </el-form-item>
        <el-form-item label="Schedule Deactivation">
          <el-switch v-model="editForm.scheduleDeactivation" />
        </el-form-item>
        <el-form-item label="Deactivation Date" v-if="editForm.scheduleDeactivation">
          <el-date-picker v-model="editForm.scheduledDeactivation.date" type="datetime" />
        </el-form-item>
        <el-form-item label="Tags">
          <el-tag
            v-for="tag in editForm.tags"
            :key="tag"
            closable
            @close="handleTagClose(tag)"
            style="margin-right: 10px"
          >
            {{ tag }}
          </el-tag>
          <el-input
            v-if="tagInputVisible"
            ref="tagInput"
            v-model="tagInputValue"
            size="small"
            style="width: 120px"
            @keyup.enter="handleTagInputConfirm"
            @blur="handleTagInputConfirm"
          />
          <el-button v-else size="small" @click="showTagInput">+ Add Tag</el-button>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editDialogVisible = false">Cancel</el-button>
        <el-button type="primary" @click="handleSaveEdit">Save</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="previewDialogVisible" title="Product Preview" width="60%">
      <div class="preview-container">
        <div class="preview-images">
          <el-carousel height="400px" v-if="previewProduct.images && previewProduct.images.length">
            <el-carousel-item v-for="img in previewProduct.images" :key="img">
              <el-image :src="img" fit="contain" style="width: 100%; height: 100%" />
            </el-carousel-item>
          </el-carousel>
        </div>
        <div class="preview-details">
          <h2>{{ previewProduct.title }}</h2>
          <el-divider />
          <div v-html="previewProduct.description"></div>
          <el-divider />
          <p><strong>Price:</strong> ${{ previewProduct.price }}</p>
          <p v-if="previewProduct.comparePrice">
            <strong>Compare at:</strong> ${{ previewProduct.comparePrice }}
          </p>
          <p><strong>Vendor:</strong> {{ previewProduct.vendor }}</p>
          <p><strong>Tags:</strong> {{ previewProduct.tags?.join(', ') }}</p>
        </div>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, nextTick } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useProductStore } from '@/stores/products'
import dayjs from 'dayjs'

const productStore = useProductStore()

const activeTab = ref('pending')
const selectedProducts = ref([])
const currentPage = ref(1)
const pageSize = ref(20)
const editDialogVisible = ref(false)
const previewDialogVisible = ref(false)
const editForm = ref({})
const previewProduct = ref({})
const tagInputVisible = ref(false)
const tagInputValue = ref('')
const tagInput = ref(null)

const products = computed(() => productStore.products)
const pendingCount = computed(() => products.value.filter(p => p.status === 'pending' && !p.approved).length)
const totalProducts = computed(() => filteredProducts.value.length)

const filteredProducts = computed(() => {
  let filtered = products.value.filter(p => {
    if (activeTab.value === 'scheduled') {
      return p.scheduledActivation || p.scheduledDeactivation
    }
    return p.status === activeTab.value
  })
  
  const start = (currentPage.value - 1) * pageSize.value
  const end = start + pageSize.value
  return filtered.slice(start, end)
})

const formatDate = (date) => {
  return date ? dayjs(date).format('YYYY-MM-DD') : '-'
}

const getStatusType = (status) => {
  const types = {
    pending: 'warning',
    draft: 'info',
    active: 'success',
    archived: 'danger'
  }
  return types[status] || 'info'
}

const handleSelectionChange = (val) => {
  selectedProducts.value = val
}

const handleTabChange = () => {
  currentPage.value = 1
  selectedProducts.value = []
}

const handleEdit = (product) => {
  editForm.value = { ...product }
  editForm.value.scheduleActivation = !!product.scheduledActivation
  editForm.value.scheduleDeactivation = !!product.scheduledDeactivation
  editDialogVisible.value = true
}

const handlePreview = (product) => {
  previewProduct.value = product
  previewDialogVisible.value = true
}

const handleApprove = async (product) => {
  try {
    await productStore.approveProduct(product._id)
    ElMessage.success('Product approved successfully')
  } catch (error) {
    ElMessage.error('Failed to approve product')
  }
}

const handleBulkApprove = async () => {
  try {
    await ElMessageBox.confirm(
      `Approve ${selectedProducts.value.length} selected products?`,
      'Confirm Approval'
    )
    
    for (const product of selectedProducts.value) {
      await productStore.approveProduct(product._id)
    }
    
    ElMessage.success('Products approved successfully')
    selectedProducts.value = []
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error('Failed to approve products')
    }
  }
}

const handleBulkDelete = async () => {
  try {
    await ElMessageBox.confirm(
      `Delete ${selectedProducts.value.length} selected products?`,
      'Warning',
      {
        confirmButtonText: 'Delete',
        cancelButtonText: 'Cancel',
        type: 'warning'
      }
    )
    
    for (const product of selectedProducts.value) {
      await productStore.deleteProduct(product._id)
    }
    
    ElMessage.success('Products deleted successfully')
    selectedProducts.value = []
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error('Failed to delete products')
    }
  }
}

const handleSaveEdit = async () => {
  try {
    if (!editForm.value.scheduleActivation) {
      delete editForm.value.scheduledActivation
    }
    if (!editForm.value.scheduleDeactivation) {
      delete editForm.value.scheduledDeactivation
    }
    
    await productStore.updateProduct(editForm.value._id, editForm.value)
    ElMessage.success('Product updated successfully')
    editDialogVisible.value = false
  } catch (error) {
    ElMessage.error('Failed to update product')
  }
}

const handleScrapeNew = () => {
  ElMessage.info('Starting product scraping...')
  productStore.triggerScraping()
}

const handleTagClose = (tag) => {
  editForm.value.tags = editForm.value.tags.filter(t => t !== tag)
}

const showTagInput = () => {
  tagInputVisible.value = true
  nextTick(() => {
    tagInput.value?.focus()
  })
}

const handleTagInputConfirm = () => {
  if (tagInputValue.value) {
    if (!editForm.value.tags) {
      editForm.value.tags = []
    }
    editForm.value.tags.push(tagInputValue.value)
  }
  tagInputVisible.value = false
  tagInputValue.value = ''
}

const handleSizeChange = (val) => {
  pageSize.value = val
  currentPage.value = 1
}

const handlePageChange = (val) => {
  currentPage.value = val
}

onMounted(() => {
  productStore.fetchProducts()
})
</script>

<style scoped>
.product-manager {
  padding: 20px;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.actions {
  display: flex;
  gap: 10px;
}

.badge {
  margin-left: 10px;
}

.preview-container {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 30px;
}

.preview-details h2 {
  margin-bottom: 15px;
}

.el-pagination {
  margin-top: 20px;
  justify-content: flex-end;
}
</style>