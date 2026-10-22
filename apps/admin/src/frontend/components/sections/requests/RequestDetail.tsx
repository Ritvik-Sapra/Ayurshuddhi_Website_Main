import type { ReactNode } from "react";
import { ContactButtons } from "@/frontend/components/ui/ContactButtons";
import { InfoPanel } from "@/frontend/components/ui/InfoPanel";
import { RequestStatusBadge } from "@/frontend/components/ui/StatusBadge";
import { WhenCell } from "@/frontend/components/ui/WhenCell";
import { common } from "@/frontend/content/common";
import { consultationTypes, requestStatusLabels, timeWindows } from "@/frontend/content/labels";
import { requestDetail } from "@/frontend/content/requests";
import { formatDate, humanizeSlug } from "@/frontend/lib/format";
import { mailtoHref } from "@/frontend/lib/links";
import { buttonClass } from "@/frontend/lib/ui";

export type RequestDetailData = {
  reference: string;
  createdAt: string;
  updatedAt: string;
  status: keyof typeof requestStatusLabels;
  preferredDate: string;
  timeWindow: keyof typeof timeWindows;
  consultationType: keyof typeof consultationTypes;
  name: string;
  phone: string;
  email: string;
  notes: string | null;
  clinicNotes: string | null;
  serviceSlug: string;
  serviceName: string | null;
};

const { fields, sections } = requestDetail;

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-card border border-border p-6">
      <h2 className="mb-4 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}

/** Patient, Request and the clinic's own notes for one request. Read-only. */
export function RequestDetail({ request, now }: { request: RequestDetailData; now: Date }) {
  return (
    <div className="flex flex-col gap-6">
      <Card title={sections.patient}>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Field label={fields.name}>{request.name}</Field>
          <Field label={fields.phone}>
            <span className="font-mono">{request.phone}</span>
          </Field>
          <Field label={fields.email}>
            <a href={mailtoHref(request.email)} className="break-all underline">
              {request.email}
            </a>
          </Field>
        </dl>
        <ContactButtons phone={request.phone} className="mt-4" />
        <a
          href={mailtoHref(request.email)}
          className={`${buttonClass.secondary} mt-2 w-full sm:w-auto`}
        >
          {common.emailAction}
        </a>
      </Card>

      <Card title={sections.request}>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Field label={fields.service}>
            {request.serviceName ?? humanizeSlug(request.serviceSlug)}
          </Field>
          <Field label={fields.type}>{consultationTypes[request.consultationType]}</Field>
          <Field label={fields.date}>{formatDate(request.preferredDate, now)}</Field>
          <Field label={fields.window}>{timeWindows[request.timeWindow]}</Field>
          <Field label={fields.status}>
            <RequestStatusBadge status={request.status} />
            <span className="block text-sm text-ink-muted">
              {requestStatusLabels[request.status].meaning}
            </span>
          </Field>
          <Field label={fields.received}>
            <WhenCell iso={request.createdAt} now={now} />
          </Field>
          <Field label={fields.updated}>
            <WhenCell iso={request.updatedAt} now={now} />
          </Field>
          <Field label={requestDetail.referenceLabel}>
            <span className="font-mono">{request.reference}</span>
          </Field>
          <Field label={fields.note}>{request.notes?.trim() || requestDetail.noNote}</Field>
        </dl>
      </Card>

      <Card title={sections.clinic}>
        {request.clinicNotes?.trim() ? (
          <p className="whitespace-pre-wrap break-words">{request.clinicNotes}</p>
        ) : (
          <InfoPanel>
            <p>{requestDetail.noClinicNotes}</p>
          </InfoPanel>
        )}
      </Card>
    </div>
  );
}
