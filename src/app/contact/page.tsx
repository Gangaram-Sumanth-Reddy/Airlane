import { Phone, MessageCircle } from "lucide-react";

import { EnquiryForm } from "@/components/forms/enquiry-form";
import { AppBar } from "@/components/site/app-bar";
import { primaryButtonClass, secondaryButtonClass } from "@/components/booking/form-controls";
import { pageMeta } from "@/lib/seo";
import { site, whatsappHref } from "@/lib/site";
import { cn } from "@/lib/utils";

export const metadata = pageMeta({
  title: "Contact",
  description: "Call or WhatsApp Airlane about an airport cab in Bengaluru.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <article className="mx-auto grid w-full max-w-5xl gap-8 px-4 pb-4 lg:grid-cols-2 lg:px-8 lg:pt-14">
      <div>
        <div className="lg:hidden">
          <AppBar title="Support" />
        </div>
        <h1 className="hidden text-3xl font-bold tracking-tight lg:block">Support</h1>
        <p className="mt-3 text-base leading-6 text-muted-foreground">
          Call or WhatsApp {site.phoneDisplay}. Opening WhatsApp does not send the message. You still press Send.
        </p>
        <div className="mt-6 grid gap-3">
          <a className={cn(primaryButtonClass, "gap-2")} href={`tel:${site.phoneTel}`}>
            <Phone aria-hidden="true" className="size-5" />
            Call Airlane
          </a>
          <a className={cn(secondaryButtonClass, "gap-2")} href={whatsappHref()}>
            <MessageCircle aria-hidden="true" className="size-5" />
            WhatsApp Airlane
          </a>
        </div>
        <p className="mt-5 text-sm leading-6 text-muted-foreground">
          {site.address}. For a booking you already made, keep the reference ready. Published support hours have not been set.
        </p>
      </div>
      <div className="rounded-3xl border border-border bg-white p-4 lg:p-6">
        <h2 className="text-lg font-semibold">Send a message</h2>
        <p className="mt-1 text-sm text-muted-foreground">This form is for a question. It does not reserve a cab.</p>
        <div className="mt-4">
          <EnquiryForm mode="contact" />
        </div>
      </div>
    </article>
  );
}
