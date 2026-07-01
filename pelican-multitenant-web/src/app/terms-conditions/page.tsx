"use client";

import Image from "next/image";

export default function TermsConditionsPage() {
  return (
    <div className="w-full min-h-screen bg-gray-50">
      {/* Header */}
      <header className="sticky top-0 left-0 right-0 z-50 w-full bg-[#100E42] px-4 py-2 sm:px-6 sm:py-3">
        <div className="flex items-center gap-3">
          <Image
            src="/Logo/logo.png"
            alt="Pelican"
            width={120}
            height={40}
            className="h-8 w-auto sm:h-10"
          />
        </div>
      </header>

      {/* Main Content */}
      <div className="w-full p-4 sm:p-6">
        <div className="max-w-2xl mx-auto">
          <div className="bg-white border border-[#E4E7EC] rounded-2xl p-6 sm:p-8 shadow-sm">
            {/* Title */}
            <div className="mb-6">
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-2">
                Terms and Conditions
              </h1>
            </div>

            {/* Content */}
            <div className="prose prose-sm sm:prose-base max-w-none text-gray-700 space-y-6">
              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">1. Introduction</h2>
                <p className="mb-4">
                  Welcome to Pelican. These Terms and Conditions (&quot;Terms&quot;) govern your use
                  of our services, website, and platform. By accessing or using our services, you
                  agree to be bound by these Terms. If you do not agree to these Terms, please do
                  not use our services.
                </p>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">2. Acceptance of Terms</h2>
                <p className="mb-4">
                  By creating an account, accessing, or using our platform, you acknowledge that you
                  have read, understood, and agree to be bound by these Terms and our Privacy
                  Policy. These Terms apply to all users of the service, including without
                  limitation users who are browsers, vendors, customers, merchants, and contributors
                  of content.
                </p>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">3. Use of Service</h2>
                <p className="mb-4">
                  You agree to use our service only for lawful purposes and in accordance with these
                  Terms. You agree not to use the service:
                </p>
                <ul className="list-disc pl-6 mb-4 space-y-2">
                  <li>
                    In any way that violates any applicable national or international law or
                    regulation
                  </li>
                  <li>
                    To transmit, or procure the sending of, any advertising or promotional material
                    without our prior written consent
                  </li>
                  <li>
                    To impersonate or attempt to impersonate the company, a company employee,
                    another user, or any other person or entity
                  </li>
                  <li>
                    In any way that infringes upon the rights of others, or in any way is illegal,
                    threatening, fraudulent, or harmful
                  </li>
                </ul>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">4. User Accounts</h2>
                <p className="mb-4">
                  When you create an account with us, you must provide information that is accurate,
                  complete, and current at all times. You are responsible for safeguarding the
                  password and for all activities that occur under your account. You must notify us
                  immediately upon becoming aware of any breach of security or unauthorized use of
                  your account.
                </p>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">
                  5. Intellectual Property
                </h2>
                <p className="mb-4">
                  The service and its original content, features, and functionality are and will
                  remain the exclusive property of Pelican and its licensors. The service is
                  protected by copyright, trademark, and other laws. Our trademarks and trade dress
                  may not be used in connection with any product or service without our prior
                  written consent.
                </p>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">6. Payment Terms</h2>
                <p className="mb-4">
                  If you purchase a subscription or make a payment through our service, you agree to
                  provide current, complete, and accurate purchase and account information. You
                  agree to promptly update your account and other information, including your email
                  address and credit card numbers and expiration dates, so that we can complete your
                  transactions and contact you as needed.
                </p>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">
                  7. Limitation of Liability
                </h2>
                <p className="mb-4">
                  In no event shall Pelican, nor its directors, employees, partners, agents,
                  suppliers, or affiliates, be liable for any indirect, incidental, special,
                  consequential, or punitive damages, including without limitation, loss of profits,
                  data, use, goodwill, or other intangible losses, resulting from your use of the
                  service.
                </p>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">8. Termination</h2>
                <p className="mb-4">
                  We may terminate or suspend your account and bar access to the service
                  immediately, without prior notice or liability, for any reason whatsoever,
                  including without limitation if you breach the Terms. Upon termination, your right
                  to use the service will immediately cease.
                </p>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">9. Changes to Terms</h2>
                <p className="mb-4">
                  We reserve the right, at our sole discretion, to modify or replace these Terms at
                  any time. If a revision is material, we will provide at least 30 days notice prior
                  to any new terms taking effect. What constitutes a material change will be
                  determined at our sole discretion.
                </p>
              </section>

              <section>
                <h2 className="text-xl font-semibold text-gray-900 mb-3">
                  10. Contact Information
                </h2>
                <p className="mb-4">
                  If you have any questions about these Terms and Conditions, please contact us at:
                </p>
                <p className="mb-4">
                  Email: support@pelican.com
                  <br />
                  Address: Pelican Pvt. Ltd., United Kingdom
                </p>
              </section>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="mt-6 text-center text-xs text-gray-600 sm:mt-10 sm:text-sm pb-6">
        <div className="flex flex-col items-center gap-1">
          <div className="flex flex-col items-center gap-1 mt-2 sm:mt-3">
            <div className="flex items-center text-[#242424] font-medium">
              <span className="mr-[-15px] mb-1 text-xs sm:text-sm">Powered by</span>
              <Image
                src="/Logo/logo_pelican.svg"
                alt="Pelican"
                className="h-4 sm:h-5"
                width={80}
                height={80}
              />
            </div>

            <p className="text-[10px] text-[#242424] sm:text-xs">
              © Copyright {new Date().getFullYear()} Pelican Pvt. Ltd. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
