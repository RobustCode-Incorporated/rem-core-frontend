import { defineStore } from 'pinia'
import axios from 'axios'
import { i18n } from '../i18n.js'
import { errorText } from '../utils/errors.js'
import { requestKeys } from '../utils/requestKeys.js'

const t = (key) => i18n.global.t(key)
const keys = requestKeys()

/**
 * CATALOG STORE
 * Gestion de l'inventaire et du catalogue produits.
 */
export const useCatalogStore = defineStore('catalog', {
  state: () => ({
    products: [],
    loading: false,
    error: null
  }),

  getters: {
    /**
     * Filtre les produits en rupture de stock.
     */
    outOfStockProducts: (state) => {
      if (!Array.isArray(state.products)) return []
      
      return state.products.filter(p => {
        // On vérifie les deux syntaxes possibles (DB snake_case vs JS camelCase)
        const quantity = parseFloat(p.stock_quantity || p.stockQuantity || 0)
        return quantity <= 0
      })
    }
  },

  actions: {
    /**
     * Récupération du catalogue produits par entreprise.
     */
    async fetchProducts() {
      this.loading = true
      this.error = null
      
      try {
        // 🎯 CORRECTION CHIRURGICALE : Utilisation de VITE_API_URL + Fallback de sécurité
        const apiUrl = import.meta.env.VITE_API_URL || '/api'
        
        const companyId = localStorage.getItem('companyId')
        const token = localStorage.getItem('token')

        if (!companyId || !token) {
          throw new Error("Authentification invalide.")
        }

        const response = await axios.get(`${apiUrl}/products`, {
          params: { company_id: companyId },
          headers: { Authorization: `Bearer ${token}` }
        })

        this.products = Array.isArray(response.data) ? response.data : []

      } catch (err) {
        console.error('Catalog Store Error:', err)
        this.error = errorText(t, err, t('product.loadError'))
        this.products = []
      } finally {
        this.loading = false
      }
    },

    /**
     * Enregistrement d'un nouvel article.
     * @param {Object} productData - { name, purchasePrice, sellingPrice, stockQuantity, minStockAlert, currency }
     */
    async saveProduct(productData) {
      this.loading = true
      this.error = null
      
      try {
        // 🎯 CORRECTION CHIRURGICALE : Utilisation de VITE_API_URL + Fallback de sécurité
        const apiUrl = import.meta.env.VITE_API_URL || '/api'
        
        const companyId = localStorage.getItem('companyId')
        const token = localStorage.getItem('token')

        // On envoie toutes les données du formulaire + l'ID de l'entreprise
        await axios.post(`${apiUrl}/products`, 
          { 
            ...productData, 
            company_id: companyId 
          },
          { 
            headers: { Authorization: `Bearer ${token}`, 'X-Idempotency-Key': keys.for(productData) } 
          }
        )
        keys.done()
        
        // Rafraîchissement automatique du catalogue après succès
        await this.fetchProducts() 
        return true

      } catch (err) {
        console.error('Save Product Error:', err)
        // Récupération de l'erreur spécifique envoyée par le serveur
        this.error = errorText(t, err, t('product.saveError'))
        return false
      } finally {
        this.loading = false
      }
    }
  }
})