import type { Metadata } from "next";
import { prisma } from "@/lib/db";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "VYBEX privacy policy — how we collect, use, and protect your personal data.",
};

export default async function PrivacyPolicyPage() {
  const business = await prisma.businessSetting.findUnique({ where: { id: "default" } });
  const brand = business?.brandName ?? "VYBEX";
  const email = business?.supportEmail ?? "[support email pending configuration]";
  const entity = business?.legalEntityName ?? "[Legal Entity Name Pending Configuration in Admin]";

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
      <div>
        <div className="font-mono text-xs uppercase tracking-[0.2em] text-ash mb-2">Legal</div>
        <h1 className="font-display text-4xl font-bold text-obsidian">Privacy Policy</h1>
        <p className="text-sm text-ash mt-2">Last updated: {new Date().toLocaleDateString("en-IN", { year: "numeric", month: "long", day: "numeric" })}</p>
      </div>

      <div className="prose prose-sm max-w-none text-obsidian space-y-6 leading-relaxed">
        <p>This Privacy Policy describes how <strong>{entity}</strong> (operating as <strong>{brand}</strong>, &quot;we&quot;, &quot;our&quot;, &quot;us&quot;) collects, uses, and protects your personal information when you use our website and services.</p>

        <h2 className="font-display text-xl font-bold mt-8">1. Information We Collect</h2>
        <ul className="list-disc list-inside space-y-2 text-ash">
          <li><strong>Contact information:</strong> Name, email address, phone number, and delivery address provided during order checkout or enquiry submission.</li>
          <li><strong>Order data:</strong> Garment selection, fit, size, colour, artwork placement, and estimated pricing details associated with your order reference.</li>
          <li><strong>Uploaded artwork:</strong> Image files you upload to the customizer are stored in private, non-publicly-accessible storage. They are accessed only by studio staff for production review purposes.</li>
          <li><strong>Session cookies:</strong> An HTTP-only cart session cookie is used to persist your cart across browser sessions. It contains no personally identifiable information.</li>
        </ul>

        <h2 className="font-display text-xl font-bold mt-8">2. How We Use Your Information</h2>
        <ul className="list-disc list-inside space-y-2 text-ash">
          <li>Processing and fulfilling your custom print order.</li>
          <li>Contacting you via WhatsApp or email for artwork review and order confirmation.</li>
          <li>Responding to customer enquiries and bulk order requests.</li>
          <li>Internal analytics and production management.</li>
        </ul>

        <h2 className="font-display text-xl font-bold mt-8">3. Artwork Uploads & Intellectual Property</h2>
        <p className="text-ash">By uploading artwork to our customizer, you declare that you own or have obtained all necessary commercial rights to the artwork. We use your uploaded files solely for production of your order. Original files are stored securely and not publicly accessible or shared with third parties.</p>

        <h2 className="font-display text-xl font-bold mt-8">4. Data Retention</h2>
        <p className="text-ash">Order data, customer contact details, and uploaded artwork are retained for a reasonable period to fulfil orders and handle any post-delivery concerns. You may request deletion of your data by contacting us at {email}.</p>

        <h2 className="font-display text-xl font-bold mt-8">5. Third Parties</h2>
        <p className="text-ash">We use WhatsApp Business for order confirmation communications. This is subject to WhatsApp&apos;s and Meta&apos;s privacy policies. We do not sell, rent, or share your personal data with other third parties for marketing purposes.</p>

        <h2 className="font-display text-xl font-bold mt-8">6. Contact</h2>
        <p className="text-ash">For privacy-related queries, write to: <strong>{email}</strong></p>
      </div>
    </div>
  );
}
