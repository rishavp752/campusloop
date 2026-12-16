import React from "react";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { ArrowLeft, Lock, Eye, Database } from "lucide-react";

export default function PrivacyPolicyPage() {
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
          Platform Privacy Standard
        </span>
        <h1 className="font-sora font-light text-3xl md:text-4xl text-text tracking-tight">
          Privacy <span className="font-semibold">policy.</span>
        </h1>
        <p className="text-sm text-muted mt-2 leading-relaxed">
          How data is handled, stored, protected, and shared across {siteConfig.name}.
        </p>
      </div>

      <div className="border border-border rounded-[20px] bg-soft/20 p-6 md:p-8 flex flex-col gap-8 text-sm leading-relaxed">
        <section className="flex flex-col gap-2">
          <h2 className="font-sora font-medium text-base text-text flex items-center gap-2">
            <Lock className="w-4 h-4 text-primary" />
            <span>1. Zero Personal Contact Collection</span>
          </h2>
          <p className="text-xs text-muted leading-relaxed">
            {siteConfig.name} does NOT require, collect, or store personal email addresses, phone numbers, Google profiles, or Facebook accounts. Registration is handled directly via student usernames, cryptographically hashed passwords, and local master Recovery Keys.
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="font-sora font-medium text-base text-text flex items-center gap-2">
            <Eye className="w-4 h-4 text-primary" />
            <span>2. Public vs. Private Visibility Model</span>
          </h2>
          <div className="text-xs text-muted space-y-2 leading-relaxed">
            <p>
              <strong>Public Data:</strong> Public student profiles (display name, username, bio, department, academic year, selected interest tags, flag counts, and secret admirer count) and anonymous posts and public comments can be viewed on the web by anyone visiting the platform.
            </p>
            <p>
              <strong>Private Data:</strong> Private 1-on-1 messages and anonymous messages are confidential between participants. Individual voting records, secret admirer senders, and anonymous chat sender identities are NEVER displayed publicly or revealed to recipients.
            </p>
          </div>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="font-sora font-medium text-base text-text flex items-center gap-2">
            <Database className="w-4 h-4 text-primary" />
            <span>3. Audit & Safety Attribution</span>
          </h2>
          <p className="text-xs text-muted leading-relaxed">
            To prevent abuse, doxxing, and harassment, server-side attribution logs link actions to internal account IDs for campus moderation review upon legitimate reports.
          </p>
        </section>
      </div>
    </div>
  );
}
