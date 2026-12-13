import { useQuery } from '@tanstack/react-query'
import { Button, Text, View } from 'react-native'
import { CoinGeckoAttribution } from '@/components/coingecko-attribution'
import { AppConfig } from '@/constants/app-config'
import { appStyles } from '@/constants/app-styles'
import { formatError } from '@/utils/format-error'
import { proxyApi } from '@/utils/proxy-client'

const VS = 'ars'

function money(value: number | null | undefined) {
  return value === null || value === undefined
    ? '-'
    : value.toLocaleString('es-AR', { maximumFractionDigits: 2, minimumFractionDigits: 2 })
}

export function DevCoinGeckoPanel() {
  const rate = useQuery({ queryKey: ['dev', 'rate', VS], queryFn: () => proxyApi.rate(VS) })
  const history = useQuery({ queryKey: ['dev', 'history', VS, 30], queryFn: () => proxyApi.history(VS, 30) })
  const tickers = useQuery({ queryKey: ['dev', 'tickers', 'tether', VS], queryFn: () => proxyApi.tickers('tether', VS) })

  return (
    <View style={appStyles.stack}>
      <Text style={appStyles.title}>Market data ({VS.toUpperCase()})</Text>
      <Text>Proxy: {AppConfig.proxyUrl}</Text>

      <View style={appStyles.card}>
        <Text style={{ fontWeight: 'bold' }}>/rate</Text>
        {rate.data ? (
          <>
            <Text>USDT: {money(rate.data.data.prices.tether?.price)}</Text>
            <Text>USDC: {money(rate.data.data.prices['usd-coin']?.price)}</Text>
            <Text style={{ fontSize: 12 }}>
              fetched {rate.data.fetchedAt} {rate.data.cached ? '(cached)' : ''}
            </Text>
          </>
        ) : (
          <QueryState error={rate.error} />
        )}
        <CoinGeckoAttribution />
      </View>

      <View style={appStyles.card}>
        <Text style={{ fontWeight: 'bold' }}>/history (USDT, 30 days)</Text>
        {history.data ? (
          <>
            <Text>Points: {history.data.data.points.length}</Text>
            <Text>
              First {money(history.data.data.summary.first)} / last {money(history.data.data.summary.last)}
            </Text>
            <Text>
              Min {money(history.data.data.summary.min)} / max {money(history.data.data.summary.max)}
            </Text>
          </>
        ) : (
          <QueryState error={history.error} />
        )}
        <CoinGeckoAttribution />
      </View>

      <View style={appStyles.card}>
        <Text style={{ fontWeight: 'bold' }}>/tickers (USDT/{VS.toUpperCase()})</Text>
        {tickers.data ? (
          <>
            {tickers.data.data.stats ? (
              <>
                <Text>
                  Median {money(tickers.data.data.stats.median)} (p25 {money(tickers.data.data.stats.p25)} / p75{' '}
                  {money(tickers.data.data.stats.p75)})
                </Text>
                <Text>
                  Range {money(tickers.data.data.stats.min)} to {money(tickers.data.data.stats.max)} from{' '}
                  {tickers.data.data.stats.count} tickers
                </Text>
              </>
            ) : (
              <Text>No usable tickers</Text>
            )}
            {tickers.data.data.tickers.slice(0, 8).map((row) => (
              <Text key={`${row.exchange}-${row.base}-${row.target}`} style={{ fontSize: 12 }}>
                {row.exchange}: {money(row.price)} (vol {Math.round(row.volume)}, trust {row.trustScore ?? '-'})
              </Text>
            ))}
            <Text style={{ fontSize: 12 }}>Excluded: {JSON.stringify(tickers.data.data.excluded)}</Text>
          </>
        ) : (
          <QueryState error={tickers.error} />
        )}
        <CoinGeckoAttribution />
      </View>

      <Button
        onPress={() => {
          void rate.refetch()
          void history.refetch()
          void tickers.refetch()
        }}
        title="Refresh market data"
      />
    </View>
  )
}

function QueryState({ error }: { error: unknown }) {
  return error ? <Text style={appStyles.textDanger}>{formatError(error)}</Text> : <Text>Loading...</Text>
}
