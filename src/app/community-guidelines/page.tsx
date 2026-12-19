import React from "react";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { ArrowLeft, HeartHandshake, AlertTriangle, ShieldCheck } from "lucide-react";

export default function CommunityGuidelinesPage() {
  return (
    <div className="max-w-[680px] mx-auto px-4 md:px-8 py-10 md:py-16 flex flex-col gap-8">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-xs text-muted hover:text-primary transition"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to CampusLoop</span>
      </Link>

      <div>
        <span className="eyebrow text-muted block mb-2">
          CampusLoop Community Standard
        </span>
        <h1 className="font-sora font-light text-3xl md:text-4xl text-text tracking-tight">
          Community <span className="font-semibold">guidelines.</span>
        </h1>
        <p className="text-sm text-muted mt-2 leading-relaxed">
          Our core expectations for maintaining a respectful, empowering campus social ecosystem.
        </p>
      </div>

      <div className="border border-border rounded-[20px] bg-soft/20 p-6 md:p-8 flex flex-col gap-8 text-sm leading-relaxed">
        <section className="flex flex-col gap-2">
          <h2 className="font-sora font-medium text-base text-text flex items-center gap-2">
            <HeartHandshake className="w-4 h-4 text-primary" />
            <span>1. Mutual Respect & Constructive Vibes</span>
          </h2>
          <p className="text-xs text-muted leading-relaxed">
            {siteConfig.name} exists to celebrate student identity and foster genuine connections. Green Flags celebrate real contributions, help, and positive energy. Red Flags should reflect honest constructive feedback, never organized harassment or targeted humiliation.
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="font-sora font-medium text-base text-coral flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            <span>2. Zero Tolerance Violations</span>
          </h2>
          <ul className="list-disc pl-5 text-xs text-muted space-y-2">
            <li><strong>No Doxxing or Private Data Leakage:</strong> Sharing private phone numbers, home addresses, hostel room numbers, or unconsented photographs is strictly prohibited.</li>
            <li><strong>No Targeted Bullying or Harassment:</strong> Coordinated campaigns to demean or intimidate any student or faculty will result in immediate permanent account suspension.</li>
            <li><strong>No Hate Speech or Defamation:</strong> Content attacking race, religion, gender, sexual orientation, caste, or disability will be removed immediately.</li>
            <li><strong>No Impersonation:</strong> Registering accounts falsely claiming to be official college administrators, faculty, or other real students is prohibited.</li>
          </ul>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="font-sora font-medium text-base text-text flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-primary" />
            <span>3. Protected Anonymity vs. Accountability</span>
          </h2>
          <p className="text-xs text-muted leading-relaxed">
            Anonymous posts, polls, and messages protect students&apos; freedom of expression from social peer pressure. Other students cannot see who authored an anonymous post or sent an anonymous message. However, anonymity is not impunity: internal audit attribution is securely preserved on the server so moderators can respond to lawful reports and serious safety threats.
          </p>
        </section>
      </div>
    </div>
  );
}
