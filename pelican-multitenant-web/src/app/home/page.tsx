"use client";

import {
  ArrowRight,
  Building2,
  Calendar,
  FileText,
  Hammer,
  Shield,
  Users,
  Wrench,
  Zap,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { signOut, useSession } from "next-auth/react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";

const features = [
  {
    icon: <Users className="h-6 w-6" />,
    title: "Customer Management",
    description: "Keep track of all your customers and their project history in one place.",
  },
  {
    icon: <Calendar className="h-6 w-6" />,
    title: "Project Scheduling",
    description: "Plan and schedule jobs with an easy-to-use calendar system.",
  },
  {
    icon: <FileText className="h-6 w-6" />,
    title: "Quote & Invoice Generator",
    description: "Create professional quotes and invoices with your branding.",
  },
  {
    icon: <Shield className="h-6 w-6" />,
    title: "Secure & Reliable",
    description: "Your data is protected with enterprise-grade security.",
  },
];

const trades = [
  { icon: <Wrench className="h-5 w-5" />, name: "Plumbing & Heating", popular: true },
  { icon: <Zap className="h-5 w-5" />, name: "Electrical", popular: true },
  { icon: <Hammer className="h-5 w-5" />, name: "Construction", popular: true },
  { icon: <Building2 className="h-5 w-5" />, name: "HVAC", popular: false },
];

export default function PublicLanding() {
  const { data: session } = useSession();

  const router = useRouter();
  const handleGetStarted = async () => {
    if (session?.user) {
      await signOut({ callbackUrl: "/signup" });
      return;
    }
    router.push("/signup");
  };
  const handleSignIn = async () => {
    if (session?.user) {
      await signOut({ callbackUrl: "/login" });
      return;
    }
    router.push("/login");
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-gray-50 dark:from-gray-900 dark:to-gray-800">
      {/* Header */}
      <header className="border-b bg-white/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <Link href="/home">
                <Image
                  src="/Logo/logo_pelican.svg"
                  alt="Pelican logo"
                  width={100}
                  height={100}
                  className="h-10 w-auto object-contain cursor-pointer"
                />
              </Link>
            </div>

            <div className="flex items-center space-x-4">
              <Button variant="ghost" onClick={handleSignIn}>
                Sign In
              </Button>
              <Button onClick={handleGetStarted} className="bg-orange-500 hover:bg-orange-600">
                Get Started Free
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-20">
        <div className="container mx-auto px-4 text-center">
          <div className="max-w-4xl mx-auto">
            <Badge className="mb-6 bg-orange-100 text-orange-800 border-orange-200">
              Built for UK Trade Professionals
            </Badge>
            <h1 className="text-5xl md:text-6xl font-bold text-gray-900 mb-6">
              Grow Your Trade Business with <span className="text-orange-500">Pelican</span>
            </h1>
            <p className="text-xl text-gray-600 mb-8 max-w-3xl mx-auto">
              The complete business management platform designed specifically for plumbers,
              electricians, builders, and all trade professionals across the UK.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button
                size="lg"
                onClick={handleGetStarted}
                className="bg-orange-500 hover:bg-orange-600 px-8 py-4 text-lg"
              >
                Start Free Trial
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                onClick={handleSignIn}
                className="px-8 py-4 text-lg"
              >
                Sign In to Account
              </Button>
            </div>
            <p className="text-sm text-gray-500 mt-4">
              No credit card required • Setup in 10 minutes • Cancel anytime
            </p>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 bg-white">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-gray-900 mb-4">
              Everything You Need to Run Your Trade Business
            </h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              From customer management to invoicing, Pelican handles all the admin so you can focus
              on what you do best.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {features.map(feature => (
              <Card key={feature.title} className="text-center hover:shadow-lg transition-shadow">
                <CardHeader>
                  <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center mx-auto mb-4">
                    <div className="text-orange-500">{feature.icon}</div>
                  </div>
                  <CardTitle className="text-lg">{feature.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-gray-600">{feature.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Trades Section */}
      <section className="py-20 bg-gray-50">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-gray-900 mb-4">Built for Every Trade</h2>
            <p className="text-xl text-gray-600">
              Whether you&apos;re a solo trader or run a team, Pelican adapts to your business.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {trades.map((trade, index) => (
              <div key={index} className="flex items-center space-x-3 p-4 bg-white rounded-lg">
                <div className="text-orange-500">{trade.icon}</div>
                <span className="font-medium">{trade.name}</span>
                {trade.popular && (
                  <Badge variant="secondary" className="text-xs">
                    Popular
                  </Badge>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-gray-900 text-white">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-4xl font-bold mb-4">Ready to Transform Your Trade Business?</h2>
          <p className="text-xl text-gray-300 mb-8 max-w-2xl mx-auto">
            Join thousands of trade professionals who trust Pelican to manage their business
            operations.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button
              size="lg"
              onClick={handleGetStarted}
              className="bg-orange-500 hover:bg-orange-600 px-8 py-4 text-lg"
            >
              Start Your Free Trial
              <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
          </div>
          <p className="text-sm text-gray-400 mt-4">
            Setup takes less than 10 minutes • No technical knowledge required
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-800 text-gray-300 py-12">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Link href="/home">
                <Image
                  src="/Logo/logo_pelican.svg"
                  alt="Pelican logo"
                  width={100}
                  height={100}
                  className="h-10 w-auto object-contain cursor-pointer"
                />
              </Link>
            </div>
            <div className="text-sm">
              © Copyright {new Date().getFullYear()} Pelican Pvt. Ltd. All rights reserved.
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
