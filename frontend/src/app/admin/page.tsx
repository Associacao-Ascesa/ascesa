import { addDays, differenceInCalendarDays } from 'date-fns'

import { prisma } from '@/lib/prisma'
import { requireSession } from '@/lib/require-session'
import { ReportService } from '@/services/report.service'
import { shiftIsoMonth, spIsoMonth, startOfSpDay } from '@/lib/utils-date'
import { ContentOverview } from './_sections/content-overview'
import { DashboardCharts } from './_sections/dashboard-charts'
import { OperationStats } from './_sections/operation-stats'
import { PendingEvaluations } from './_sections/pending-evaluations'
import { RecentRegistrations } from './_sections/recent-registrations'
import { UpcomingEvents } from './_sections/upcoming-events'

export default async function AdminPage() {
  await requireSession()

  const now = new Date()
  const todayStart = startOfSpDay(now)
  const toMonth = spIsoMonth(now)
  const fromMonth = shiftIsoMonth(toMonth, -5)

  const [
    counts,
    statusGroups,
    pendingGroups,
    upcomingEvents,
    eventsIn30Days,
    newVolunteers30d,
    previousVolunteers30d,
    animalGroups,
    recentRegistrations,
    monthlyRegistrations,
  ] = await Promise.all([
    Promise.all([
      prisma.area.count(),
      prisma.project.count(),
      prisma.volunteer.count(),
      prisma.post.count(),
      prisma.animal.count(),
      prisma.paymentMethod.count(),
      prisma.testimonial.count(),
      prisma.fiscalNote.count(),
      prisma.user.count(),
      prisma.teamMember.count(),
      prisma.partner.count(),
      prisma.document.count(),
      prisma.galleryImage.count(),
    ]),
    prisma.registration.groupBy({
      by: ['status'],
      _count: { _all: true },
    }),
    prisma.registration.groupBy({
      by: ['projectId'],
      where: { status: 'PENDING' },
      _count: { _all: true },
      _min: { createdAt: true },
    }),
    prisma.project.findMany({
      where: { eventDate: { gte: todayStart } },
      orderBy: { eventDate: 'asc' },
      take: 4,
      select: {
        id: true,
        title: true,
        eventDate: true,
        location: true,
        vacancies: true,
        area: { select: { title: true } },
        registrations: { select: { status: true } },
      },
    }),
    prisma.project.count({
      where: { eventDate: { gte: todayStart, lt: addDays(todayStart, 30) } },
    }),
    prisma.volunteer.count({
      where: { createdAt: { gte: addDays(now, -30) } },
    }),
    prisma.volunteer.count({
      where: { createdAt: { gte: addDays(now, -60), lt: addDays(now, -30) } },
    }),
    prisma.animal.groupBy({
      by: ['status'],
      _count: { _all: true },
    }),
    prisma.registration.findMany({
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: {
        id: true,
        status: true,
        createdAt: true,
        volunteer: { select: { name: true } },
        project: { select: { id: true, title: true } },
      },
    }),
    ReportService.findMonthlyRegistrations({ fromMonth, toMonth }),
  ])

  const [
    areasCount,
    projectsCount,
    volunteersCount,
    postsCount,
    animalsCount,
    paymentMethodsCount,
    testimonialsCount,
    fiscalNotesCount,
    usersCount,
    teamMembersCount,
    partnersCount,
    documentsCount,
    galleryImagesCount,
  ] = counts

  const pendingTop = pendingGroups
    .sort(
      (a, b) =>
        (a._min.createdAt?.getTime() ?? 0) - (b._min.createdAt?.getTime() ?? 0),
    )
    .slice(0, 5)

  const pendingProjects = pendingTop.length
    ? await prisma.project.findMany({
        where: { id: { in: pendingTop.map((group) => group.projectId) } },
        select: {
          id: true,
          title: true,
          eventDate: true,
          area: { select: { title: true } },
          _count: { select: { registrations: true } },
        },
      })
    : []

  const pendingQueue = pendingTop.flatMap((group) => {
    const project = pendingProjects.find((item) => item.id === group.projectId)
    if (!project || !group._min.createdAt) return []

    return [
      {
        id: project.id,
        title: project.title,
        areaTitle: project.area.title,
        eventDate: project.eventDate?.toISOString() ?? null,
        pendingCount: group._count._all,
        totalRegistrations: project._count.registrations,
        waitingDays: differenceInCalendarDays(
          todayStart,
          startOfSpDay(group._min.createdAt),
        ),
      },
    ]
  })

  const statusCounts = Object.fromEntries(
    statusGroups.map((group) => [group.status, group._count._all]),
  ) as Record<'PENDING' | 'APPROVED' | 'REJECTED', number>

  const registrationsByStatus = (['PENDING', 'APPROVED', 'REJECTED'] as const).map(
    (status) => ({
      status,
      count: statusCounts[status] ?? 0,
    }),
  )

  const animalCounts = Object.fromEntries(
    animalGroups.map((group) => [group.status, group._count._all]),
  ) as Record<'AVAILABLE' | 'ADOPTED' | 'FOSTERED', number>

  const upcoming = upcomingEvents.flatMap((event) => {
    if (!event.eventDate) return []

    return [
      {
        id: event.id,
        title: event.title,
        areaTitle: event.area.title,
        eventDate: event.eventDate.toISOString(),
        location: event.location,
        vacancies: event.vacancies,
        approvedCount: event.registrations.filter((item) => item.status === 'APPROVED').length,
        pendingCount: event.registrations.filter((item) => item.status === 'PENDING').length,
      },
    ]
  })

  const recent = recentRegistrations.map((registration) => ({
    id: registration.id,
    projectId: registration.project.id,
    volunteerName: registration.volunteer.name,
    projectTitle: registration.project.title,
    status: registration.status,
    createdAt: registration.createdAt.toISOString(),
  }))

  return (
    <div className="space-y-4 px-4 lg:px-6">
      <OperationStats
        pending={statusCounts.PENDING ?? 0}
        oldestPending={
          pendingQueue[0]
            ? {
                projectId: pendingQueue[0].id,
                waitingDays: pendingQueue[0].waitingDays,
              }
            : null
        }
        eventsIn30Days={eventsIn30Days}
        nextEventDate={upcoming[0]?.eventDate ?? null}
        newVolunteers30d={newVolunteers30d}
        previousVolunteers30d={previousVolunteers30d}
        availableAnimals={animalCounts.AVAILABLE ?? 0}
        adoptedAnimals={animalCounts.ADOPTED ?? 0}
      />

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <PendingEvaluations projects={pendingQueue} />
        <UpcomingEvents events={upcoming} />
      </div>

      <DashboardCharts
        registrationsByMonth={monthlyRegistrations.months}
        registrationsByStatus={registrationsByStatus}
      />

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <RecentRegistrations registrations={recent} />
        <ContentOverview
          areas={areasCount}
          projects={projectsCount}
          volunteers={volunteersCount}
          posts={postsCount}
          animals={animalsCount}
          paymentMethods={paymentMethodsCount}
          testimonials={testimonialsCount}
          fiscalNotes={fiscalNotesCount}
          users={usersCount}
          teamMembers={teamMembersCount}
          partners={partnersCount}
          documents={documentsCount}
          galleryImages={galleryImagesCount}
        />
      </div>
    </div>
  )
}
