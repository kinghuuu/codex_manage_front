import request from '@/utils/request'

// 登录
export const loginApi = (data) => {
  return request({
    method: 'POST',
    url: '/axios/api/auth/login',
    data: data,
  }).then((res) => res.data)
}

// 注册
export const registerApi = (data) => {
  return request({
    method: 'POST',
    url: '/axios/api/auth/register',
    data: data,
  }).then((res) => res.data)
}
