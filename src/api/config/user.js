import request from '@/utils/request'

// 获取用户列表
export const getUserListApi = (params) => {
  return request({
    method: 'GET',
    url: '/axios/api/users',
    params,
  }).then((res) => res.data)
}

// 获取用户信息
export const getUserInfoApi = (id) => {
  return request({
    method: 'GET',
    url: `/axios/api/users/${id}`,
  }).then((res) => res.data)
}

// 创建用户
export const createUserApi = (data) => {
  return request({
    method: 'POST',
    url: '/axios/api/users',
    data,
  }).then((res) => res.data)
}

// 更新用户
export const updateUserApi = (id, data) => {
  return request({
    method: 'PUT',
    url: `/axios/api/users/${id}`,
    data,
  }).then((res) => res.data)
}

// 删除用户
export const deleteUserApi = (id) => {
  return request({
    method: 'DELETE',
    url: `/axios/api/users/${id}`,
  }).then((res) => res.data)
}
