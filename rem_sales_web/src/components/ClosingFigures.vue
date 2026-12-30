<template>
  <p v-if="!totals.length" class="no-sale">{{ $t('fiscal.noSale') }}</p>
  <section v-for="x in totals" :key="x.currency" class="figures">
    <h4>{{ x.currency }}</h4>
    <table>
      <thead><tr><th></th><th class="num">{{ $t('fiscal.count') }}</th><th class="num">{{ $t('fiscal.net') }}</th><th class="num">{{ $t('fiscal.vat') }}</th><th class="num">{{ $t('fiscal.gross') }}</th></tr></thead>
      <tbody>
        <tr v-for="kind in ['invoices', 'credit_notes']" :key="kind">
          <td>{{ $t(`fiscal.${kind}`) }}<small v-if="x[kind].count">{{ x[kind].last === x[kind].first ? x[kind].first : `${x[kind].first} ${$t('fiscal.to')} ${x[kind].last}` }}</small></td>
          <td class="num">{{ x[kind].count }}</td>
          <td v-for="k in ['net', 'vat', 'gross']" :key="k" class="num">{{ money(x[kind][k], x.currency) }}</td>
        </tr>
        <tr class="result">
          <td>{{ $t('fiscal.result') }}</td><td></td>
          <td v-for="k in ['net', 'vat', 'gross']" :key="k" class="num">{{ money(x.result[k], x.currency) }}</td>
        </tr>
      </tbody>
    </table>
    <table v-if="x.rates.length">
      <thead><tr><th>{{ $t('fiscal.byRate') }}</th><th class="num">{{ $t('fiscal.net') }}</th><th class="num">{{ $t('fiscal.vat') }}</th><th class="num">{{ $t('fiscal.creditedNet') }}</th><th class="num">{{ $t('fiscal.creditedVat') }}</th></tr></thead>
      <tbody>
        <tr v-for="r in x.rates" :key="r.rate">
          <td>{{ formatRate(r.rate, locale) }}</td>
          <td v-for="k in ['net', 'vat', 'credited_net', 'credited_vat']" :key="k" class="num">{{ money(r[k], x.currency) }}</td>
        </tr>
      </tbody>
    </table>
    <p class="line"><span>{{ $t('fiscal.payments', { count: x.payments.count }) }}</span><strong>{{ money(x.payments.amount, x.currency) }}</strong></p>
    <template v-if="x.cumulative">
      <p class="line"><span>{{ $t('fiscal.cumulativeInvoiced') }}</span><strong>{{ money(x.cumulative.invoiced_gross, x.currency) }}</strong></p>
      <p class="line"><span>{{ $t('fiscal.cumulativeCredited') }}</span><strong>{{ money(x.cumulative.credited_gross, x.currency) }}</strong></p>
    </template>
  </section>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import { formatMoney, formatRate } from '../utils/money.js'

defineProps({ totals: { type: Array, required: true } })
const { locale } = useI18n()
const money = (value, currency) => formatMoney(value, currency, locale.value)
</script>

<style scoped>
.no-sale { color: #475569; }
.figures { margin-top: 14px; overflow-x: auto; }
.figures h4 { font-size: 0.9rem; border-bottom: 2px solid #000; padding-bottom: 4px; }
table { width: 100%; border-collapse: collapse; font-size: 0.8rem; margin-bottom: 10px; break-inside: avoid; }
th { font-weight: 400; color: #555; text-align: left; padding: 6px 8px 6px 0; border-bottom: 1px solid #ccc; }
td { padding: 6px 8px 6px 0; border-bottom: 1px solid #eee; vertical-align: top; }
td small { display: block; color: #555; }
.num { text-align: right; white-space: nowrap; }
.result td { font-weight: 700; border-bottom: none; }
.line { display: flex; justify-content: space-between; gap: 16px; margin: 0; padding: 4px 8px 4px 0; font-size: 0.8rem; color: #111; }
.line strong { white-space: nowrap; }
</style>
