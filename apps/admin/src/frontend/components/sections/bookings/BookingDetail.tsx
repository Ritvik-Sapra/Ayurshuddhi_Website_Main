import type { ReactNode } from "react";
import { ContactButtons } from "@/frontend/components/ui/ContactButtons";
import { InfoPanel } from "@/frontend/components/ui/InfoPanel";
import { StatusBadge } from "@/frontend/components/ui/StatusBadge";
import { WhenCell } from "@/frontend/components/ui/WhenCell";
import { bookingDetail } from "@/frontend/content/bookings";
import { common } from "@/frontend/content/common";
import { consultationTypes, paymentModes } from "@/frontend/content/labels";
import { formatDate, formatDateTime, formatMoney, formatTime } from "@/frontend/lib/format";
import { mailtoHref } from "@/frontend/lib/links";
import { bookingStatusEntry } from "@/frontend/lib/status";
import { buttonClass } from "@/frontend/lib/ui";
import type { BookingStatus } from "@ayurshuddhi/shared/memberBookings";

export type BookingDetailData = {
  reference: string;
  startsAt: string;
  endsAt: string;
  createdAt: string;
  consentAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  status: BookingStatus;
  consultationType: "in_person" | "online_video";
  paymentMode: "pay_at_clinic" | "online";
  pricePaise: number;
  notes: string | null;
  serviceName: string;
  practitionerName: string;
  hasAccount: boolean;
  patientName: string | null;
  patientPhone: string | null;
  patientEmail: string | null;
};

const { fields, sections } = bookingDetail;

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-card border border-border p-6">
      <h2 className="mb-4 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Fields({ children }: { children: ReactNode }) {
  return <dl className="grid gap-4 sm:grid-cols-2">{children}</dl>;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}

/** Patient, Visit, Payment and Consent for one booking, one idea per card. */
export function BookingDetail({ booking, now }: { booking: BookingDetailData; now: Date }) {
  const status = bookingStatusEntry(booking.status, booking.endsAt, now);
  const payment = paymentModes[booking.paymentMode];
  const email = booking.patientEmail ? mailtoHref(booking.patientEmail) : null;

  return (
    <div className="flex flex-col gap-6">
      <Card title={sections.patient}>
        <Fields>
          <Field label={fields.name}>{booking.patientName ?? bookingDetail.none}</Field>
          <Field label={fields.account}>
            {booking.hasAccount ? bookingDetail.account.member : bookingDetail.account.guest}
          </Field>
          <Field label={fields.phone}>
            {booking.patientPhone ? (
              <span className="font-mono">{booking.patientPhone}</span>
            ) : (
              bookingDetail.none
            )}
          </Field>
          <Field label={fields.email}>
            {booking.patientEmail ? (
              email ? (
                <a href={email} className="break-all underline">
                  {booking.patientEmail}
                </a>
              ) : (
                <span className="break-all">{booking.patientEmail}</span>
              )
            ) : (
              bookingDetail.none
            )}
          </Field>
        </Fields>
        {booking.patientPhone ? (
          <ContactButtons phone={booking.patientPhone} className="mt-4" />
        ) : null}
        {email ? (
          <a href={email} className={`${buttonClass.secondary} mt-2 w-full sm:w-auto`}>
            {common.emailAction}
          </a>
        ) : null}
      </Card>

      <Card title={sections.visit}>
        <Fields>
          <Field label={fields.service}>{booking.serviceName}</Field>
          <Field label={fields.practitioner}>{booking.practitionerName}</Field>
          <Field label={fields.date}>{formatDate(booking.startsAt, now)}</Field>
          <Field label={fields.time}>
            {bookingDetail.timeRange(formatTime(booking.startsAt), formatTime(booking.endsAt))}
          </Field>
          <Field label={fields.type}>{consultationTypes[booking.consultationType]}</Field>
          <Field label={fields.status}>
            <StatusBadge status={booking.status} endsAt={booking.endsAt} now={now} />
            <span className="block text-sm text-ink-muted">{status.meaning}</span>
          </Field>
          <Field label={fields.received}>
            <WhenCell iso={booking.createdAt} now={now} />
          </Field>
          <Field label={bookingDetail.referenceLabel}>
            <span className="font-mono">{booking.reference}</span>
          </Field>
          <Field label={fields.note}>{booking.notes?.trim() || bookingDetail.noNote}</Field>
          {booking.cancelledAt ? (
            <Field label={fields.cancelled}>
              {bookingDetail.cancelledOn(formatDateTime(booking.cancelledAt, now))}
              {booking.cancelReason ? (
                <span className="block text-sm text-ink-muted">
                  {fields.cancelReason}: {booking.cancelReason}
                </span>
              ) : null}
            </Field>
          ) : null}
        </Fields>
      </Card>

      <Card title={sections.payment}>
        <Fields>
          <Field label={fields.mode}>
            {payment.label}
            <span className="block text-sm text-ink-muted">{payment.meaning}</span>
          </Field>
          <Field label={fields.amount}>
            <span className="font-mono">{formatMoney(booking.pricePaise)}</span>
          </Field>
        </Fields>
      </Card>

      <Card title={sections.consent}>
        {booking.consentAt ? (
          <p>{bookingDetail.consentGiven(formatDateTime(booking.consentAt, now))}</p>
        ) : (
          <InfoPanel>
            <p>{bookingDetail.consentMissing}</p>
          </InfoPanel>
        )}
      </Card>
    </div>
  );
}
