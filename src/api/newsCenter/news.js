import request from '@/utils/request'

// 获取新闻分类
export const getNewsCategoriesApi = () => {
  return request({
    method: 'GET',
    url: `/axios/api/news/categories`,
  }).then((res) => res.data)
}

// 获取新闻列表, 分页查询
export const getNewsListApi = (params) => {
  return request({
    method: 'GET',
    url: `/axios/api/news/list`,
    params,
  }).then((res) => res.data)
}

// 获取新闻详情
export const getNewsDetailApi = (params) => {
  return request({
    method: 'GET',
    url: `/axios/api/news/detail`,
    params,
  }).then((res) => res.data)
}
