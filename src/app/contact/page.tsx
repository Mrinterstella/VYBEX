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
        <div className="font-mono text-xs uppercase tracking-[0.2em] text-ash mb-2">Get in Touch</div>
        <h1 className="font-display text-5xl font-bold text-obsidian">Contact the Studio</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-10">
        <div className="lg:col-span-2 space-y-6">
          <div className="border border-border-light bg-white p-6 space-y-4 text-sm">
            <div>
              <div className="font-mono text-xs uppercase tracking-widest text-ash mb-1">Studio</div>
              <p className="font-semibold text-obsidian">{business?.brandName ?? "VYBEX"}</p>
              <p className="text-ash">{business?.businessAddress ?? "Address pending configuration in Admin"}</p>
            </div>
            <div>
              <div className="font-mono text-xs uppercase tracking-widest text-ash mb-1">Email</div>
              <p className="text-obsidian font-mono">{business?.supportEmail ?? "Pending configuration"}</p>
            </div>
            <div>
              <div className="font-mono text-xs uppercase tracking-widest text-ash mb-1">WhatsApp / Phone</div>
              <p className="text-obsidian font-mono">
                {business?.whatsappNumber
                  ? `+${business.whatsappNumber}`
                  : "WhatsApp number pending configuration in Admin"}
              </p>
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
