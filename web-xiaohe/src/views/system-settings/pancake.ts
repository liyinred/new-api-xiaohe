import request from '@/utils/http'
import { endpoint } from './options'
import type { Values } from './sections'
const base = endpoint + 'waffo-pancake/'
interface Store {
  id: string
  name: string
  onetimeProducts: { id: string; name: string }[]
}
interface Pair {
  store_id: string
  product_id: string
}

/** 兼容支付接口以 message 返回状态的响应格式，仅用于 Pancake。 */
function normalize(body: string) {
  const result = typeof body === 'string' ? JSON.parse(body) : body
  return {
    ...result,
    success: result.message === 'success',
    message: result.message === 'error' ? String(result.data) : result.message
  }
}

/** 查询已保存凭证的商店，避免将私钥写入 URL。 */
export function listStores() {
  return request.get<{ stores: Store[] }>({ url: base + 'catalog', transformResponse: normalize })
}

/** 提取配对和保存时需要的商户参数。 */
function credentials(values: Values) {
  return {
    merchant_id: values.WaffoPancakeMerchantID,
    private_key: values.WaffoPancakePrivateKey,
    return_url: values.WaffoPancakeReturnURL
  }
}

/** 创建远端店铺和单次支付商品，返回绑定标识。 */
export function createPair(values: Values) {
  return request.post<Pair>({
    url: base + 'pair',
    params: credentials(values),
    transformResponse: normalize
  })
}

/** 由服务端验证商户凭证并一次性保存绑定。 */
export function savePancake(values: Values) {
  return request.post<Pair>({
    url: base + 'save',
    params: {
      ...credentials(values),
      store_id: values.WaffoPancakeStoreID,
      product_id: values.WaffoPancakeProductID
    },
    transformResponse: normalize
  })
}
