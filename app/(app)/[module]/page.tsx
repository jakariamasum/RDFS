import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { ModulePlaceholder } from '@/components/shared/module-placeholder'
import { NAV_GROUPS, PLANNED_MODULES } from '@/lib/constants/navigation'

interface ModulePageProps {
  params: Promise<{ module: string }>
}

export function generateStaticParams() {
  return Object.keys(PLANNED_MODULES).map((module) => ({ module }))
}

export async function generateMetadata({ params }: ModulePageProps): Promise<Metadata> {
  const { module } = await params
  const item = PLANNED_MODULES[module]
  return item ? { title: item.label, description: item.description } : {}
}

export default async function PlannedModulePage({ params }: ModulePageProps) {
  const { module } = await params
  const item = PLANNED_MODULES[module]
  if (!item) notFound()

  const group = NAV_GROUPS.find((entry) => entry.id === item.group)?.label ?? ''

  return (
    <ModulePlaceholder
      title={item.label}
      description={item.description}
      group={group}
      icon={item.icon}
    />
  )
}
