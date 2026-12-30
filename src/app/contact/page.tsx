import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { EnquiryForm } from "@/components/EnquiryForm";

export const metadata: Metadata = {
  title: "Contact Us",
  description: "Get in touch with the VYBEX studio for custom print enquiries, general questions, or project consultations.",
};

export default async function ContactPage() {
  const business = await prisma.businessSetting.findUnique({ where: { id: "default" } });

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
      <div>
        <div className="font-mono text-xs uppercase tracking-[0.2em] text-vx-muted mb-2">Get in Touch</div>
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-vx-heading">Contact the Studio</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-10">
        <div className="lg:col-span-2 space-y-6">
          <div className="border border-vx-divider bg-vx-surface rounded-2xl p-6 space-y-4 text-sm">
            <div>
              <div className="font-mono text-xs uppercase tracking-widest text-vx-muted mb-1">Studio</div>
              <p className="font-semibold text-vx-heading">{business?.brandName ?? "VYBEX"}</p>
              <p className="text-vx-muted">{business?.businessAddress ?? "Address pending configuration in Admin"}</p>
            </div>
            <div>
              <div className="font-mono text-xs uppercase tracking-widest text-vx-muted mb-1">Email</div>
              <p className="text-vx-text font-mono">{business?.supportEmail ?? "Pending configuration"}</p>
            </div>
            <div>
              <div className="font-mono text-xs uppercase tracking-widest text-vx-muted mb-1">WhatsApp / Phone</div>
              <p className="text-vx-text font-mono">
                {business?.whatsappNumber
                  ? `+${business.whatsappNumber}`
                  : "WhatsApp number pending configuration in Admin"}
              </p>
            </div>
            <div className="pt-3 border-t border-vx-divider">
              <a href="/support" className="font-mono text-xs text-vx-heading font-bold hover:underline">
                Need order help? Open Support Centre →
              </a>
            </div>
          </div>
        </div>

        <div className="lg:col-span-3">
          <EnquiryForm
            type="CONTACT"
            heading="Send a Message"
            submitLabel="Send Enquiry"
          />
        </div>
      </div>
    </div>
  );
}
