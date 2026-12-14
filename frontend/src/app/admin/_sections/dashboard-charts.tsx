'use client'

import { Bar, BarChart, Cell, Pie, PieChart, XAxis } from 'recharts'
import { CalendarRange, PieChart as PieChartIcon } from 'lucide-react'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import { EmptyState } from '@/components/empty-state'
import { monthLabel, registrationStatusLabels } from '@/lib/report-format'

type RegistrationStatusKey = 'PENDING' | 'APPROVED' | 'REJECTED'

type DashboardChartsProps = {
  registrationsByMonth: { month: string; count: number }[]
  registrationsByStatus: { status: RegistrationStatusKey; count: number }[]
}

const STATUS_COLORS: Record<RegistrationStatusKey, string> = {
  PENDING: 'var(--chart-2)',
  APPROVED: 'var(--chart-3)',
  REJECTED: 'var(--chart-4)',
}

const statusConfig: ChartConfig = {
  PENDING: { label: registrationStatusLabels.PENDING, color: STATUS_COLORS.PENDING },
  APPROVED: { label: registrationStatusLabels.APPROVED, color: STATUS_COLORS.APPROVED },
  REJECTED: { label: registrationStatusLabels.REJECTED, color: STATUS_COLORS.REJECTED },
}

/** '2026-06' → '06/26' (eixo compacto; o resto da UI usa monthLabel '06/2026'). */
function shortMonth(isoMonth: string): string {
  const [year, month] = isoMonth.split('-')
  return `${month}/${year.slice(2)}`
}

export function DashboardCharts({
  registrationsByMonth,
  registrationsByStatus,
}: DashboardChartsProps) {
  const monthTotal = registrationsByMonth.reduce((sum, point) => sum + point.count, 0)
  const peak = registrationsByMonth.reduce<{ month: string; count: number } | null>(
    (best, point) => (best == null || point.count > best.count ? point : best),
    null,
  )

  const statusTotal = registrationsByStatus.reduce((sum, item) => sum + item.count, 0)
  const pieData = registrationsByStatus.filter((item) => item.count > 0)

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2" data-testid="dashboard-charts">
      <Card>
        <CardHeader>
          <CardTitle>Inscrições por mês</CardTitle>
          <CardDescription>
            {monthTotal === 0
              ? 'Nenhuma inscrição nos últimos 6 meses'
              : `${monthTotal} inscrições nos últimos 6 meses${
                  peak && peak.count > 0 ? ` · pico em ${monthLabel(peak.month)}` : ''
                }`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {monthTotal === 0 ? (
            <EmptyState
              icon={CalendarRange}
              title="Nenhuma inscrição nos últimos 6 meses"
              description="O gráfico aparece quando as inscrições começarem a chegar."
            />
          ) : (
            <ChartContainer
              config={{ count: { label: 'Inscrições', color: 'var(--chart-1)' } }}
              className="h-64 w-full"
            >
              <BarChart data={registrationsByMonth} margin={{ top: 8, right: 8, bottom: 0 }}>
                <XAxis
                  dataKey="month"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  tickFormatter={shortMonth}
                />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      labelFormatter={(value) => monthLabel(String(value))}
                    />
                  }
                />
                <Bar
                  dataKey="count"
                  fill="var(--color-count)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={48}
                />
              </BarChart>
            </ChartContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Inscrições por status</CardTitle>
          <CardDescription>Distribuição das inscrições em eventos.</CardDescription>
        </CardHeader>
        <CardContent>
          {statusTotal === 0 ? (
            <EmptyState
              icon={PieChartIcon}
              title="Nenhuma inscrição registrada"
              description="A distribuição por status aparece quando houver inscrições."
            />
          ) : (
            <>
              <div className="relative h-64">
                <ChartContainer config={statusConfig} className="size-full">
                  <PieChart>
                    <ChartTooltip
                      content={<ChartTooltipContent nameKey="status" hideLabel />}
                    />
                    <Pie
                      data={pieData}
                      dataKey="count"
                      nameKey="status"
                      innerRadius={55}
                      outerRadius={80}
                      paddingAngle={2}
                      strokeWidth={0}
                    >
                      {pieData.map((item) => (
                        <Cell key={item.status} fill={STATUS_COLORS[item.status]} />
                      ))}
                    </Pie>
                  </PieChart>
                </ChartContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-semibold tabular-nums">{statusTotal}</span>
                  <span className="text-xs text-muted-foreground">inscrições</span>
                </div>
              </div>

              <ul className="mt-4 space-y-2">
                {registrationsByStatus.map((item) => {
                  const percentage =
                    statusTotal === 0 ? 0 : Math.round((item.count / statusTotal) * 100)

                  return (
                    <li key={item.status} className="flex items-center gap-2 text-sm">
                      <span
                        aria-hidden
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: STATUS_COLORS[item.status] }}
                      />
                      <span className="text-muted-foreground">
                        {registrationStatusLabels[item.status]}
                      </span>
                      <span className="ml-auto font-medium tabular-nums">{item.count}</span>
                      <span className="w-10 text-right text-xs tabular-nums text-muted-foreground">
                        {percentage}%
                      </span>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
