'use client'

import { MapPin } from 'lucide-react'

import { SectionPanel } from '@/components/shared/section-panel'
import type { CampaignDetailData } from '@/lib/types'

function LocationCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-muted/30 px-3.5 py-3">
      <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="mt-1 text-sm font-medium text-foreground">{value}</dd>
    </div>
  )
}

export function CampaignLocationsTab({ data }: { data: CampaignDetailData }) {
  const { campaign } = data
  const { location, affectedWards, affectedVillages } = campaign

  return (
    <div className="space-y-4">
      <SectionPanel
        title="Administrative coverage"
        description="Division, district, upazila and union where this campaign is implemented."
      >
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <LocationCell label="Division" value={location.division} />
          <LocationCell label="District" value={location.district} />
          <LocationCell label="Upazila" value={location.upazila} />
          <LocationCell label="Union" value={location.union} />
        </dl>
      </SectionPanel>

      <div className="grid gap-4 md:grid-cols-2">
        <SectionPanel
          title="Affected wards"
          description={`${affectedWards.length} ward${affectedWards.length === 1 ? '' : 's'} covered in ${location.union} Union.`}
        >
          {affectedWards.length === 0 ? (
            <p className="text-sm text-muted-foreground">No wards recorded.</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {affectedWards.map((ward) => (
                <li
                  key={ward}
                  className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-medium text-foreground"
                >
                  <MapPin className="size-3 text-primary" aria-hidden="true" />
                  Ward {ward}
                </li>
              ))}
            </ul>
          )}
        </SectionPanel>

        <SectionPanel
          title="Affected villages & paras"
          description={`${affectedVillages.length} village${affectedVillages.length === 1 ? '' : 's'} or para${affectedVillages.length === 1 ? '' : 's'} covered by this campaign.`}
        >
          {affectedVillages.length === 0 ? (
            <p className="text-sm text-muted-foreground">No villages recorded.</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {affectedVillages.map((village) => (
                <li
                  key={village}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1 text-xs font-medium text-foreground"
                >
                  {village}
                </li>
              ))}
            </ul>
          )}
        </SectionPanel>
      </div>

      <SectionPanel
        title="Coverage summary"
        description="Combined geographic reach recorded for this campaign."
      >
        <div className="flex items-start gap-3 rounded-lg border border-border bg-muted/30 px-4 py-3">
          <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          <p className="text-sm leading-relaxed text-foreground text-pretty">
            {data.stats.affectedWards} ward{data.stats.affectedWards === 1 ? '' : 's'} and{' '}
            {data.stats.affectedVillages} village{data.stats.affectedVillages === 1 ? '' : 's'} across{' '}
            {location.union} Union, {location.upazila} Upazila, {location.district} District,{' '}
            {location.division} Division.
          </p>
        </div>
      </SectionPanel>
    </div>
  )
}
