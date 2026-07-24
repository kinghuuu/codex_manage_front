// 存储
export const setToken = (val) => {
  localStorage.setItem('localTokenStorage', val)
}

// 获取
export const getToken = () => {
  return localStorage.getItem('localTokenStorage')
}

// 删除
export const removeToken = () => {
  localStorage.removeItem('localTokenStorage')
}
