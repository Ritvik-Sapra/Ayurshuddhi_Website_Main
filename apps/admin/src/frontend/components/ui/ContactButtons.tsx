import { common } from "@/frontend/content/common";
import { phoneLinks } from "@/frontend/lib/links";
import { buttonClass } from "@/frontend/lib/ui";

/**
 * Call and WhatsApp for one phone number: full-width, 44px-tall buttons on phones, small buttons
 * in a row on larger screens. Opens WhatsApp in a new tab so the panel stays where it is.
 */
export function ContactButtons({ phone, className = "" }: { phone: string; className?: string }) {
  const links = phoneLinks(phone);
  if (!links) return null;
  const { tel, whatsapp } = links;
  return (
    <div className={`flex flex-col gap-2 sm:flex-row ${className}`}>
      <a href={tel} className={`${buttonClass.secondary} w-full sm:w-auto`}>
        {common.call}
      </a>
      <a
        href={whatsapp}
        target="_blank"
        rel="noopener noreferrer"
        className={`${buttonClass.secondary} w-full sm:w-auto`}
      >
        {common.whatsapp}
      </a>
    </div>
  );
}
