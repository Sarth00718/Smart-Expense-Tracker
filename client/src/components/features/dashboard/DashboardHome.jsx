import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import {
  Wallet,
  ArrowUpRight,
  ArrowDownLeft,
  Percent,
  Plus,
  ArrowRight,
  Utensils,
  Car,
  ShoppingBag,
  Receipt,
  Briefcase,
  HeartPulse,
  Film,
  Plane,
  GraduationCap,
  Layers,
} from 'lucide-react'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts'
import { useData } from '../../../hooks/useData'
import {
  State,
  Title,
  Progress,
  useSpace,
  useMonth,
  inr,
  nice,
  route,
  monthName,
  dateKey,
} from '../../ui/Workspace'
import { Export } from '../../ui/Export'
const palette = ['#3b82f6', '#10b981', '#f97316', '#8b5cf6', '#ef4444', '#06b6d4']
const icons = {
  Food: Utensils,
  Transport: Car,
  Shopping: ShoppingBag,
  Bills: Receipt,
  Salary: Briefcase,
  Healthcare: HeartPulse,
  Entertainment: Film,
  Travel: Plane,
  Education: GraduationCap,
}
export function CategoryIcon({ name }) {
  const Icon = icons[name] || Layers
  return (
    <i className={'tile tint' + ((Object.keys(icons).indexOf(name) + 1) % 6)}>
      <Icon />
    </i>
  )
}
function Metrics({ p }) {
  const reduced = useReducedMotion()
  const stats = [
    ['Net cash flow', inr(p.net), Wallet, 'analytics', p.days + ' days in period'],
    [
      'Income',
      inr(p.income),
      ArrowDownLeft,
      'income',
      p.incomeCount + (p.incomeCount === 1 ? ' entry' : ' entries'),
    ],
    [
      'Expenses',
      inr(p.expenses),
      ArrowUpRight,
      'expenses',
      p.expenseCount + (p.expenseCount === 1 ? ' entry' : ' entries'),
    ],
    [
      'Savings rate',
      p.savingsRate == null ? 'N/A' : p.savingsRate + '%',
      Percent,
      'analytics',
      p.income ? 'Share of income' : 'No income yet',
    ],
  ]
  return (
    <div className="metrics">
      {stats.map(([label, value, Icon, path, note], i) => (
        <motion.div
          key={label}
          initial={reduced ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduced ? 0 : 0.24, delay: reduced ? 0 : i * 0.05 }}
        >
          <Link className={'card metric m' + i} to={route(path, { month: p.month })} style={{ display: 'block', height: '100%' }}>
            <div className="flexline">
              <i className="tile">
                <Icon />
              </i>
              {label}
            </div>
            <strong>{value}</strong>
            <small>{note}</small>
          </Link>
        </motion.div>
      ))}
    </div>
  )
}
function Flow({ p }) {
  const [cumulative, toggle] = useState(true)
  let income = 0,
    expenses = 0
  const series = p.series.map((x) => {
    income += Math.round(x.income * 100)
    expenses += Math.round(x.expenses * 100)
    return cumulative ? { ...x, income: income / 100, expenses: expenses / 100 } : x
  })
  const jump = useNavigate()
  return (
    <section className="card">
      <div className="row">
        <h2>Cash flow</h2>
        <select
          className="slim"
          value={cumulative ? 'Total' : 'Daily'}
          aria-label="Chart view"
          onChange={(e) => toggle(e.target.value === 'Total')}
        >
          <option value="Total">Cumulative</option>
          <option>Daily</option>
        </select>
      </div>
      <div className="legend">
        <span>
          <i /> Income
        </span>
        <span>
          <i /> Expenses
        </span>
      </div>
      {p.expenseCount + p.incomeCount === 0 ? (
        <p className="notice">Add your first transaction to see cash flow.</p>
      ) : (
        <div className="plot">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={series}
              margin={{ top: 12, right: 15, left: 0, bottom: 2 }}
              onClick={(s) => {
                if (s?.activeLabel)
                  jump(
                    route('expenses', {
                      startDate: cumulative ? p.start : s.activeLabel,
                      endDate: s.activeLabel,
                    }),
                  )
              }}
            >
              <defs>
                {['#10b981', '#ef4444'].map((c, i) => (
                  <linearGradient key={c} id={'fade' + i} x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor={c} stopOpacity=".24" />
                    <stop offset="100%" stopColor={c} stopOpacity=".02" />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid stroke="var(--edge)" vertical={false} strokeDasharray="4 4" />
              <XAxis
                dataKey="date"
                axisLine={false}
                tickLine={false}
                tickMargin={10}
                tickFormatter={(v) => nice(v)}
                minTickGap={22}
              />
              <YAxis
                width={52}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) =>
                  '₹' + (v >= 100000 ? v / 100000 + 'L' : v >= 1000 ? v / 1000 + 'k' : v)
                }
              />
              <Tooltip
                labelFormatter={(d) => nice(d)}
                formatter={(v, n) => [inr(v), n]}
                contentStyle={{
                  background: 'var(--paper)',
                  borderRadius: 10,
                  border: '1px solid var(--edge)',
                }}
              />
              {['income', 'expenses'].map((k, i) => (
                <Area
                  key={k}
                  name={i ? 'Expenses' : 'Income'}
                  type="monotone"
                  dataKey={k}
                  stroke={i ? '#ef4444' : '#10b981'}
                  strokeWidth={2.6}
                  fill={'url(#fade' + i + ')'}
                  isAnimationActive={false}
                  dot={p.days === 1}
                />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  )
}
function Breakdown({ p }) {
  const navigate = useNavigate()
  const groups = p.categories.slice(0, 5)
  if (p.categories.length > 5)
    groups.push({ name: 'Remaining', total: p.categories.slice(5).reduce((s, x) => s + x.total, 0) })
  const dest = (i) =>
    route('expenses', { month: p.month, ...(i < 5 ? { category: groups[i].name } : {}) })
  return (
    <section className="card">
      <div className="row">
        <h2>Spending by category</h2>
        <Link className="link" to={route('expenses', { month: p.month })} aria-label="All expenses">
          <ArrowUpRight />
        </Link>
      </div>
      {p.expenses > 0 ? (
        <div className="breakdown">
          <div className="donut">
            <PieChart width={166} height={166}>
              <Pie
                data={groups}
                dataKey="total"
                innerRadius={57}
                outerRadius={79}
                paddingAngle={2}
                startAngle={90}
                endAngle={-270}
                stroke="none"
                isAnimationActive={false}
                onClick={(_, i) => navigate(dest(i))}
              >
                {groups.map((x, i) => (
                  <Cell key={i} fill={palette[i]} />
                ))}
              </Pie>
            </PieChart>
            <div>
              <strong>{p.categories.length}</strong>
              <small>Categories</small>
            </div>
          </div>
          <div className="keys">
            {groups.map((g, i) => (
              <Link className="row" key={i} title={inr(g.total)} to={dest(i)}>
                <i style={{ background: palette[i] }} />
                <span>{g.name}</span>
                <b>{((100 * g.total) / p.expenses).toFixed(1)}%</b>
              </Link>
            ))}
          </div>
        </div>
      ) : (
        <p className="notice">No spending for this month.</p>
      )}
    </section>
  )
}
function Activity({ p }) {
  return (
    <section className="card">
      <div className="row">
        <h2>Recent transactions</h2>
        <Link className="link" to={route('expenses', { month: p.month })}>
          View all <ArrowRight />
        </Link>
      </div>
      {!p.recent.length && <p>New entries will appear here.</p>}
      {p.recent.map((x) => (
        <Link
          className="line"
          to={route(x.source ? 'income' : 'expenses', {
            startDate: dateKey(x.date),
            endDate: dateKey(x.date),
          })}
          key={x._id}
        >
          <CategoryIcon name={x.category || x.source} />
          <div className="grow">
            <b>{x.description || x.category || x.source}</b>
            <small>
              {nice(x.date)} · {x.category || x.source}
            </small>
          </div>
          <span className="tag">{x.paymentMode || 'Income'}</span>
          <b className={x.source ? 'good' : ''}>
            {x.source ? '+' : '−'}
            {inr(x.amount)}
          </b>
        </Link>
      ))}
    </section>
  )
}
function Planning({ month }) {
  const budgets = useData('/budgets', { month }),
    goals = useData('/goals')
  return (
    <div className="stack">
      {[budgets, goals].map((state, i) => {
        const k = i ? 'goals' : 'budgets',
          rows = state.data?.[k]
        return (
          <section key={k} className="card">
            <div className="row">
              <h2>{i ? 'Savings goals' : 'Budget progress'}</h2>
              <Link className="link" to={route(k, { month })}>
                Manage <ArrowRight />
              </Link>
            </div>
            <State source={state} />
            {rows?.length === 0 && (
              <Link className="empty" to={'/dashboard/' + k}>
                {i ? 'Set a savings goal' : 'Choose a spending limit'} <Plus />
              </Link>
            )}
            {rows?.slice(0, i ? 1 : 3).map((x) => (
              <div key={x.id || x._id} className="meter">
                <div className="row">
                  <b>{x.category || x.name}</b>
                  <small>
                    {inr(x.spent ?? x.current)} / {inr(x.budget ?? x.target)}
                  </small>
                </div>
                <Progress percent={x.percentage} tone={i ? 'savings' : 'budget'} />
                {!i && x.percentage >= 80 && (
                  <small className="warn">
                    {x.over ? inr(x.over) + ' over budget' : x.percentage + '% used'}
                  </small>
                )}
              </div>
            ))}
          </section>
        )
      })}
    </div>
  )
}
function Trend({ month }) {
  const [months, change] = useState('6')
  const trend = useData('/analytics/trend', { month, months })
  return (
    <section className="card">
      <div className="row">
        <h2>Monthly totals</h2>
        <select
          className="slim"
          aria-label="Period length"
          value={months}
          onChange={(e) => change(e.target.value)}
        >
          {[3, 6, 12].map((n) => (
            <option key={n} value={n}>
              {n} months
            </option>
          ))}
        </select>
      </div>
      <State source={trend} />
      <table>
        <thead>
          <tr>
            <th>Period</th>
            <th>Income</th>
            <th>Expenses</th>
            <th>Net</th>
          </tr>
        </thead>
        <tbody>
          {trend.data?.series.map((r) => (
            <tr key={r.month}>
              <td>
                <Link className="link" to={route('analytics', { month: r.month })}>
                  {r.month}
                  {r.month === dateKey().slice(0, 7) ? ' · MTD' : ''}
                </Link>
              </td>
              <td>
                <Link to={route('income', { month: r.month })}>{inr(r.income)}</Link>
              </td>
              <td>
                <Link to={route('expenses', { month: r.month })}>{inr(r.expenses)}</Link>
              </td>
              <td>{inr(r.net)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
function More({ p }) {
  const score = useData('/analytics/score'),
    forecast = useData('/analytics/predictions'),
    patterns = useData('/analytics/patterns')
  const max = Math.max(1, ...p.series.map((d) => d.expenses))
  return (
    <>
      <div className="split">
        <section className="card">
          <h2>Daily spending</h2>
          <p>{monthName(p.month)} · darker cells mean higher spending</p>
          <div className="heat">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((x) => (
              <small key={x}>{x}</small>
            ))}
            {p.series.map((x, i) => (
              <Link
                key={x.date}
                title={inr(x.expenses)}
                aria-label={x.date + ' ' + inr(x.expenses)}
                style={{
                  gridColumn: i ? undefined : new Date(x.date).getUTCDay() + 1,
                  background:
                    'color-mix(in srgb, var(--budget) ' + (x.expenses / max) * 90 + '%, var(--soft))',
                  color: x.expenses / max > 0.55 ? '#ffffff' : undefined,
                }}
                to={route('expenses', { startDate: x.date, endDate: x.date })}
              >
                {i + 1}
              </Link>
            ))}
          </div>
        </section>
        <section className="card">
          <h2>Month comparison</h2>
          <p>Previous month in full · {p.previous.month}</p>
          {['income', 'expenses', 'net'].map((k) => (
            <div className="line row" key={k}>
              <b>{k}</b>
              <span>
                {inr(p.previous[k])} → {inr(p[k])}
              </span>
            </div>
          ))}
          <p>
            Average daily spend <b>{inr(p.avgDaily)}</b>
          </p>
          <p>
            Average expense <b>{inr(p.avgTransaction)}</b>
          </p>
        </section>
      </div>
      <Trend month={p.month} />
      <section className="card">
        <h2>Current insights</h2>
        <State source={score} />
        {score.data && (
          <p>
            Spending score · {score.data.score ?? 'N/A'} / 100 · {score.data.rating}. Based on recent
            transaction frequency, category mix and amount variation over three months.
          </p>
        )}
        <State source={patterns} />
        {patterns.data?.patterns.map((x) => (
          <p key={x.type}>
            {x.description} · {x.suggestion}
          </p>
        ))}
        <State source={forecast} />
        <p>
          Estimates use up to four recent active months, weighted toward recent spending, with 5%
          projected monthly growth.
        </p>
        {forecast.data?.predictions.map((x) => (
          <p key={x.month}>
            {x.month} · {inr(x.predictedAmount)}
          </p>
        ))}
        {forecast.data?.predictions.length === 0 && (
          <small>At least 10 expenses across three months needed.</small>
        )}
      </section>
      <section className="card">
        <details>
          <summary>Daily data · {p.month}</summary>
          {p.series.map((x) => (
            <div className="row line" key={x.date}>
              {x.date}{' '}
              <span>
                +{inr(x.income)} / −{inr(x.expenses)}
              </span>
            </div>
          ))}
        </details>
      </section>
    </>
  )
}
export default function Home({ analytics }) {
  const [month, picker] = useMonth(),
    state = useData('/analytics/period', { month }),
    p = state.data
  const { open } = useSpace()
  return (
    <>
      <Title
        sub={
          p
            ? p.days
              ? '1–' +
                p.days +
                ' ' +
                monthName(month) +
                (p.through < p.end ? ' · Month to date' : ' · Full month')
              : ''
            : monthName(month)
        }
        actions={
          <>
            {picker}
            {analytics ? (
              <Export params={{ month }} title={monthName(month)} />
            ) : (
              <>
                <button className="btn" onClick={() => open('income')}>
                  <Plus />
                  Add income
                </button>
                <button className="btn primary" onClick={() => open()}>
                  <Plus />
                  Add expense
                </button>
              </>
            )}
          </>
        }
      >
        {analytics ? 'Analytics' : 'Overview'}
      </Title>
      <State source={state} />
      {p && (
        <>
          <Metrics p={p} />
          <div className="split">
            <Flow p={p} />
            <Breakdown p={p} />
          </div>
          {analytics ? (
            <More p={p} />
          ) : (
            <div className="split">
              <Activity p={p} />
              <Planning month={month} />
            </div>
          )}
        </>
      )}
    </>
  )
}
