"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import MainLayout from "../layouts/MainLayout";

// Main Coming Soon Page Component
const SimpleComingSoonPage = () => {
  const router = useRouter();

  return (
    <MainLayout>
      <div className="relative min-h-screen flex flex-col items-center justify-center text-gray-800 p-4 sm:p-6 lg:p-8 font-sans">
        <main className="flex flex-col items-center text-center max-w-1xl w-full">
          {/* Main Heading */}
          <h1 className="text-5xl sm:text-6xl md:text-7xl font-extrabold tracking-tight mb-4 p-2 text-transparent bg-clip-text bg-gradient-to-r from-orange-500 to-red-500">
            Coming Soon
          </h1>
          {/* Subheading */}
          <p className="text-lg md:text-xl text-gray-600 max-w-2xl">
            We are currently working on something new and exciting. We&apos;ll be here soon, stay
            tuned!
          </p>

          {/* Back Button as Text */}
          <button
            onClick={() => router.back()}
            className="mt-12 flex items-center gap-2 text-gray-500 hover:text-orange-600 transition-colors duration-300 font-semibold text-md"
            aria-label="Go back to previous page"
          >
            <ArrowLeft size={20} />
            <span>Go Back</span>
          </button>
        </main>
      </div>
    </MainLayout>
  );
};

export default SimpleComingSoonPage;
