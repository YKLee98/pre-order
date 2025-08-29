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
              v-if="scope.row.images && scope.row.images.length > 0"
              :src="scope.row.images[0]" 
              fit="cover"
              style="width: 80px; height: 80px; border: 1px solid #ddd;"
              :preview-src-list="scope.row.images"
              preview-teleported
              lazy
            >
              <template #error>
                <div style="display: flex; align-items: center; justify-content: center; width: 100%; height: 100%; background: #f5f7fa;">
                  <el-icon :size="30" style="color: #909399;"><Picture /></el-icon>
                </div>
              </template>
            </el-image>
            <div v-else style="width: 80px; height: 80px; display: flex; align-items: center; justify-content: center; background: #f5f7fa; border: 1px solid #ddd;">
              <el-icon :size="30" style="color: #909399;"><Picture /></el-icon>
            </div>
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
        :page-sizes="[20, 50, 100, 200, 500]"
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
          <div style="display: flex; align-items: center; gap: 10px">
            <el-input-number v-model="editForm.price" :min="0" :step="0.01" />
            <el-select v-model="editForm.markupPercent" placeholder="Add Margin" style="width: 150px" @change="applyMarkup">
              <el-option label="No Markup" :value="0" />
              <el-option label="+10% Margin" :value="10" />
              <el-option label="+15% Margin" :value="15" />
              <el-option label="+20% Margin" :value="20" />
              <el-option label="+25% Margin" :value="25" />
              <el-option label="+30% Margin" :value="30" />
              <el-option label="+40% Margin" :value="40" />
              <el-option label="+50% Margin" :value="50" />
              <el-option label="+75% Margin" :value="75" />
              <el-option label="+100% Margin" :value="100" />
            </el-select>
          </div>
        </el-form-item>
        <el-form-item label="Compare Price">
          <el-input-number v-model="editForm.comparePrice" :min="0" :step="0.01" />
        </el-form-item>
        <el-form-item label="Images">
          <div class="image-editor">
            <div class="image-list">
              <div v-for="(image, index) in editForm.images" :key="index" class="image-item">
                <el-image :src="image" fit="cover" style="width: 100px; height: 100px" />
                <div class="image-actions">
                  <el-button size="small" @click="moveImageUp(index)" :disabled="index === 0">
                    <el-icon><Top /></el-icon>
                  </el-button>
                  <el-button size="small" @click="moveImageDown(index)" :disabled="index === editForm.images.length - 1">
                    <el-icon><Bottom /></el-icon>
                  </el-button>
                  <el-button size="small" type="danger" @click="removeImage(index)">
                    <el-icon><Delete /></el-icon>
                  </el-button>
                </div>
              </div>
            </div>
            <el-input 
              v-model="newImageUrl" 
              placeholder="Add new image URL"
              style="margin-top: 10px"
              @keyup.enter="addImage"
            >
              <template #append>
                <el-button @click="addImage">Add</el-button>
              </template>
            </el-input>
          </div>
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
const pageSize = ref(50) // 기본값을 50으로 증가
const editDialogVisible = ref(false)
const previewDialogVisible = ref(false)
const editForm = ref({})
const previewProduct = ref({})
const tagInputVisible = ref(false)
const tagInputValue = ref('')
const tagInput = ref(null)
const newImageUrl = ref('')

const products = computed(() => productStore.products)
const pendingCount = computed(() => products.value.filter(p => p.status === 'pending' && !p.approved).length)

// 필터링된 전체 제품 (페이지네이션 전)
const allFilteredProducts = computed(() => {
  const filtered = products.value.filter(p => {
    if (activeTab.value === 'scheduled') {
      return p.scheduledActivation || p.scheduledDeactivation
    }
    return p.status === activeTab.value
  })
  console.log(`Filtered products for tab ${activeTab.value}:`, filtered.length)
  return filtered
})

// 전체 필터링된 제품 수
const totalProducts = computed(() => {
  const total = allFilteredProducts.value.length
  console.log('Total products:', total)
  return total
})

// 현재 페이지에 표시할 제품들
const filteredProducts = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value
  const end = start + pageSize.value
  const paginated = allFilteredProducts.value.slice(start, end)
  console.log(`Showing products ${start} to ${end}, actual count: ${paginated.length}, pageSize: ${pageSize.value}`)
  return paginated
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
  // Deep clone the product to avoid reference issues
  editForm.value = { 
    ...product,
    images: Array.isArray(product.images) ? [...product.images] : [],
    tags: Array.isArray(product.tags) ? [...product.tags] : [],
    markupPercent: 0,  // Changed from discountPercent to markupPercent
    price: product.price || 0,
    comparePrice: product.comparePrice || 0,
    description: product.description || '',
    title: product.title || '',
    groupName: product.groupName || product.artist || '',
    eventName: product.eventName || '',
    productType: product.productType || 'MD',
    preOrderDate: product.preOrderDate || '',
    shipmentDate: product.shipmentDate || product.shippingDate || ''
  }
  editForm.value.scheduleActivation = !!product.scheduledActivation
  editForm.value.scheduleDeactivation = !!product.scheduledDeactivation
  
  // Initialize newImageUrl
  newImageUrl.value = ''
  
  editDialogVisible.value = true
}

const handlePreview = (product) => {
  previewProduct.value = product
  previewDialogVisible.value = true
}

const handleApprove = async (product) => {
  try {
    const result = await productStore.approveProduct(product._id)
    if (result.success) {
      // Update the local product data
      const index = products.value.findIndex(p => p._id === product._id)
      if (index !== -1) {
        products.value[index] = { ...products.value[index], approved: true, status: 'draft' }
      }
      ElMessage.success('Product approved and saved as draft in Shopify')
    } else {
      ElMessage.error(result.error || 'Failed to approve product')
    }
  } catch (error) {
    ElMessage.error('Failed to approve product: ' + error.message)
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
    // Validate required fields
    if (!editForm.value.title) {
      ElMessage.warning('Product title is required')
      return
    }
    
    // Clean up the form data
    const updateData = {
      ...editForm.value,
      images: editForm.value.images.filter(img => img && img.startsWith('http')),
      tags: editForm.value.tags.filter(tag => tag && tag.trim()),
      price: parseFloat(editForm.value.price) || 0,
      comparePrice: parseFloat(editForm.value.comparePrice) || 0
    }
    
    if (!updateData.scheduleActivation) {
      delete updateData.scheduledActivation
    }
    if (!updateData.scheduleDeactivation) {
      delete updateData.scheduledDeactivation
    }
    
    const result = await productStore.updateProduct(editForm.value._id, updateData)
    if (result.success) {
      ElMessage.success('Product updated successfully')
      editDialogVisible.value = false
      // Refresh products list
      await productStore.fetchProducts()
    } else {
      ElMessage.error(result.error || 'Failed to update product')
    }
  } catch (error) {
    ElMessage.error('Failed to update product: ' + error.message)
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

const applyMarkup = () => {
  if (editForm.value.markupPercent > 0) {
    // Get the base price (original price)
    const basePrice = editForm.value.comparePrice || editForm.value.price || 0
    if (basePrice > 0) {
      // Add markup to the base price
      const markupAmount = basePrice * (editForm.value.markupPercent / 100)
      editForm.value.price = (parseFloat(basePrice) + markupAmount).toFixed(2)
      // Set compare price to original if not already set
      if (!editForm.value.comparePrice) {
        editForm.value.comparePrice = basePrice
      }
    }
  }
}

const addImage = () => {
  if (newImageUrl.value && newImageUrl.value.startsWith('http')) {
    if (!editForm.value.images) {
      editForm.value.images = []
    }
    editForm.value.images.push(newImageUrl.value)
    newImageUrl.value = ''
  } else {
    ElMessage.warning('Please enter a valid image URL')
  }
}

const removeImage = (index) => {
  editForm.value.images.splice(index, 1)
}

const moveImageUp = (index) => {
  if (index > 0 && editForm.value.images) {
    const images = [...editForm.value.images]
    const temp = images[index]
    images[index] = images[index - 1]
    images[index - 1] = temp
    editForm.value.images = images
  }
}

const moveImageDown = (index) => {
  if (editForm.value.images && index < editForm.value.images.length - 1) {
    const images = [...editForm.value.images]
    const temp = images[index]
    images[index] = images[index + 1]
    images[index + 1] = temp
    editForm.value.images = images
  }
}

const handleSizeChange = (val) => {
  console.log('Page size changed to:', val)
  pageSize.value = val
  currentPage.value = 1
  // Force reactivity update
  nextTick(() => {
    console.log('Updated pageSize:', pageSize.value)
  })
}

const handlePageChange = (val) => {
  console.log('Page changed to:', val)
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

.image-editor {
  width: 100%;
}

.image-list {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 10px;
}

.image-item {
  position: relative;
  border: 1px solid #ddd;
  padding: 5px;
  border-radius: 4px;
}

.image-actions {
  display: flex;
  gap: 2px;
  margin-top: 5px;
  justify-content: center;
}
</style>