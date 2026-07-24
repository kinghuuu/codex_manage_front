// 存储
export const setUserInfo = (val) => {
  localStorage.setItem('localUserInfoStorage', val)
}

// 获取
export const getUserInfo = () => {
  return localStorage.getItem('localUserInfoStorage')
}

// 删除
export const removeUserInfo = () => {
  localStorage.removeItem('localUserInfoStorage')
}
