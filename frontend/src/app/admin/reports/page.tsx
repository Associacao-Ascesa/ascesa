import Link from 'next/link'
import { UserPlus, ClipboardList, PawPrint, ChartLine, FileText } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

// Índice das funções de saída (RF_S1–RF_S5): um cartão por relatório.
const REPORT_CARDS = [
  {
    href: '/admin/reports/volunteers',
    icon: UserPlus,
    title: 'Voluntários',
    description:
      'Lista de voluntários com quantidade de inscrições, filtrável por projeto, status e período de cadastro.',
  },
  {
    href: '/admin/reports/registrations',
    icon: ClipboardList,
    title: 'Inscrições por Projeto',
    description:
      'Inscrições de voluntários em projetos/eventos, com resumo por status e por projeto.',
  },
  {
    href: '/admin/reports/animals',
    icon: PawPrint,
    title: 'Animais',
    description:
      'Panorama dos animais sob cuidado, com distribuição por espécie e filtros por porte, gênero e status.',
  },
  {
    href: '/admin/reports/monthly',
    icon: ChartLine,
    title: 'Evolução Mensal de Inscrições',
    description:
      'Série mensal de inscrições nos últimos meses (fuso America/Sao_Paulo), com pico do período.',
  },
  {
    href: '/admin/reports/transparency',
    icon: FileText,
    title: 'Transparência',
    description:
      'Inventário dos documentos institucionais por categoria e ano, com cobertura do acervo e link para cada arquivo.',
  },
] as const

export default function ReportsIndexPage() {
  return (
    <div className="px-4 lg:px-6 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Relatórios</h1>
        <p className="text-sm text-muted-foreground">
          Relatórios consultáveis na tela e exportáveis em PDF e CSV — o arquivo baixado
          contém todos os registros do filtro, não só a página exibida.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {REPORT_CARDS.map((report) => (
          <Card key={report.href}>
            <CardHeader>
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-secondary">
                <report.icon className="size-5" />
              </div>
              <CardTitle>{report.title}</CardTitle>
              <CardDescription>{report.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild variant="outline">
                <Link href={report.href}>Abrir relatório</Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
