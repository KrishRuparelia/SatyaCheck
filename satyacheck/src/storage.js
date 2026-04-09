// Async wrappers around chrome.storage.local
// Falls back to localStorage when running outside the extension (e.g. vite dev)

const isChromeExtension =
  typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local

export const getToken = () => {
  if (isChromeExtension) {
    return new Promise((resolve) => {
      chrome.storage.local.get(['token'], (result) => resolve(result.token ?? null))
    })
  }
  return Promise.resolve(localStorage.getItem('token'))
}

export const setToken = (token) => {
  if (isChromeExtension) {
    return new Promise((resolve) => {
      chrome.storage.local.set({ token }, resolve)
    })
  }
  localStorage.setItem('token', token)
  return Promise.resolve()
}

export const removeToken = () => {
  if (isChromeExtension) {
    return new Promise((resolve) => {
      chrome.storage.local.remove(['token'], resolve)
    })
  }
  localStorage.removeItem('token')
  return Promise.resolve()
}
