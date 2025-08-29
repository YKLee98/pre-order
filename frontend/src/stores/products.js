import { defineStore } from 'pinia'
import axios from 'axios'

export const useProductStore = defineStore('products', {
  state: () => ({
    products: [],
    loading: false,
    error: null
  }),

  actions: {
    async fetchProducts(filters = {}) {
      this.loading = true
      try {
        // Fetch all products without pagination limit
        const response = await axios.get('/api/products', { 
          params: { 
            ...filters, 
            limit: 10000  // Fetch all products
          } 
        })
        if (response.data.success) {
          this.products = response.data.products
        }
      } catch (error) {
        this.error = error.message
      } finally {
        this.loading = false
      }
    },

    async approveProduct(productId) {
      const response = await axios.post(`/api/products/${productId}/approve`)
      if (response.data.success) {
        const index = this.products.findIndex(p => p._id === productId)
        if (index !== -1) {
          this.products[index] = response.data.product
        }
      }
      return response.data
    },

    async updateProduct(productId, data) {
      const response = await axios.put(`/api/products/${productId}`, data)
      if (response.data.success) {
        const index = this.products.findIndex(p => p._id === productId)
        if (index !== -1) {
          this.products[index] = response.data.product
        }
      }
      return response.data
    },

    async deleteProduct(productId) {
      const response = await axios.delete(`/api/products/${productId}`)
      if (response.data.success) {
        this.products = this.products.filter(p => p._id !== productId)
      }
      return response.data
    },

    async triggerScraping() {
      const response = await axios.post('/api/scraper/scrape')
      if (response.data.success) {
        await this.fetchProducts()
      }
      return response.data
    }
  }
})