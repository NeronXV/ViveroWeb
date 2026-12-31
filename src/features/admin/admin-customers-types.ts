export interface AdminCustomer {
  id: string
  fullName: string
  email: string | null
  phone: string | null
}

export interface CustomerAccountLink {
  fullName: string
  email: string | null
  status: 'NONE' | 'PENDING' | 'LINKED' | 'UNAVAILABLE'
}

export interface UpsertCustomerInput {
  id: string | null
  fullName: string
  email: string | null
  phone: string | null
  isActive: boolean
}

export interface UpsertCustomerResponse {
  id: string
  fullName: string
  email: string | null
  phone: string | null
  isActive: boolean
  createdAt: string
  updatedAt: string
}
