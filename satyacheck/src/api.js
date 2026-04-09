import axios from 'axios'
import { getToken } from './storage'

const BASE = 'http://127.0.0.1:5000/api'

const authHeaders = async () => {
  const token = await getToken()
  return { headers: { Authorization: `Bearer ${token}` } }
}

export const register = (data) =>
  axios.post(`${BASE}/auth/register`, data)

export const login = (data) =>
  axios.post(`${BASE}/auth/login`, data)

export const analyze = async (data) => {
  const config = await authHeaders()
  return axios.post(`${BASE}/analyze`, data, config)
}

export const chat = async (data) => {
  const config = await authHeaders()
  return axios.post(`${BASE}/chat`, data, config)
}

export const history = async () => {
  const config = await authHeaders()
  return axios.get(`${BASE}/history`, config)
}