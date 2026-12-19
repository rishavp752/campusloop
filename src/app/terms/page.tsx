import React from "react";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { ArrowLeft } from "lucide-react";

export default function TermsOfServicePage() {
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
          Terms of Service
        </span>
        <h1 className="font-sora font-light text-3xl md:text-4xl text-text tracking-tight">
          Terms of <span className="font-semibold">service.</span>
        </h1>
        <p className="text-sm text-muted mt-2 leading-relaxed">
          Terms governing participation on {siteConfig.name}.
        </p>
      </div>

      <div className="border border-border rounded-[20px] bg-soft/20 p-6 md:p-8 flex flex-col gap-8 text-sm leading-relaxed">
        <section className="flex flex-col gap-2">
          <h2 className="font-sora font-medium text-base text-text">
            1. Independent Student Platform
          </h2>
          <p className="text-xs text-muted leading-relaxed">
            {siteConfig.disclaimer} This platform is created and stewarded independently by student developers for community interaction. It is not managed or endorsed by college administrative bodies.
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="font-sora font-medium text-base text-text">
            2. Student Community Membership
          </h2>
          <p className="text-xs text-muted leading-relaxed">
            Account registration is open to students across all colleges and universities. Users confirm their college, department, and academic year during registration and agree to abide by our Community Guidelines.
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="font-sora font-medium text-base text-text">
            3. User Content & Intellectual Property
          </h2>
          <p className="text-xs text-muted leading-relaxed">
            Students retain ownership of the thoughts, questions, and profile information they publish. By posting content to public areas of the platform, you grant {siteConfig.name} a non-exclusive license to display this content to fellow users and campus visitors.
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="font-sora font-medium text-base text-coral">
            4. Termination & Suspension
          </h2>
          <p className="text-xs text-muted leading-relaxed">
            Campus moderators reserve the right to suspend or remove accounts violating community standards, participating in targeted harassment, or disrupting platform security.
          </p>
        </section>
      </div>
    </div>
  );
}
