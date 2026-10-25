import { WhenCell } from "@/frontend/components/ui/WhenCell";
import { messageDetail, messagesPage } from "@/frontend/content/messages";
import { mailtoHref, phoneLinks } from "@/frontend/lib/links";
import { buttonClass } from "@/frontend/lib/ui";

export type MessageDetailData = {
  name: string;
  email: string;
  phone: string | null;
  subject: string | null;
  message: string;
  handled: boolean;
  createdAt: string;
};

const { fields } = messageDetail;

/** One contact message in full, with reply buttons. */
export function MessageDetail({ message, now }: { message: MessageDetailData; now: Date }) {
  const phone = message.phone ? phoneLinks(message.phone) : null;
  const reply = mailtoHref(message.email, message.subject ?? messagesPage.noSubject);
  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-card border border-border p-6">
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-ink-muted">{fields.name}</dt>
            <dd>{message.name}</dd>
          </div>
          <div>
            <dt className="text-sm text-ink-muted">{fields.received}</dt>
            <dd>
              <WhenCell iso={message.createdAt} now={now} />
            </dd>
          </div>
          <div>
            <dt className="text-sm text-ink-muted">{fields.email}</dt>
            <dd className="break-all">{message.email}</dd>
          </div>
          <div>
            <dt className="text-sm text-ink-muted">{fields.phone}</dt>
            <dd>
              {message.phone ? (
                <span className="font-mono">{message.phone}</span>
              ) : (
                messageDetail.none
              )}
            </dd>
          </div>
        </dl>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          {reply ? (
            <a href={reply} className={`${buttonClass.primary} w-full sm:w-auto`}>
              {messageDetail.replyByEmail}
            </a>
          ) : null}
          {phone ? (
            <>
              <a
                href={phone.whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className={`${buttonClass.secondary} w-full sm:w-auto`}
              >
                {messageDetail.whatsapp}
              </a>
              <a href={phone.tel} className={`${buttonClass.secondary} w-full sm:w-auto`}>
                {messageDetail.call}
              </a>
            </>
          ) : null}
        </div>
      </section>
      <section className="rounded-card border border-border p-6">
        <h2 className="mb-4 text-lg font-semibold">{messageDetail.messageHeading}</h2>
        <p className="whitespace-pre-wrap break-words">{message.message}</p>
      </section>
    </div>
  );
}
