import type { StringKey } from '@/features/i18n/strings'
import { ProxyError } from '@/utils/proxy-client'

/** Plain-language text for a judge mode failure, from the proxy's error code. */
export function judgeErrorKey(errorOrCode: unknown): StringKey {
  const code = typeof errorOrCode === 'string' ? errorOrCode : errorOrCode instanceof ProxyError ? errorOrCode.code : 'network'
  switch (code) {
    case 'payer_empty':
      return 'judge.errorPayerEmpty'
    case 'rate_limited':
      return 'judge.errorRateLimited'
    case 'reference_used':
      return 'judge.errorReferenceUsed'
    case 'already_funded':
      return 'judge.errorAlreadyFunded'
    case 'demo_disabled':
    case 'impostor_missing':
      return 'judge.errorDisabled'
    case 'network':
      return 'judge.errorNetwork'
    default:
      return 'judge.errorGeneric'
  }
}
