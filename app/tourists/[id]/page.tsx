import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { ShieldCheck, MessageSquare, Globe, Calendar } from "lucide-react";
import Link from "next/link";
import { getCountryFlag } from "@/lib/utils";
import { SocialLinksBadges } from "@/components/profile/SocialLinks";

export const dynamic = "force-dynamic";

export default async function TouristProfileViewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tourist = await prisma.user.findFirst({
    where: {
      OR: [{ username: id }, { id: id }],
      role: { in: ["TOURIST", "ADMIN"] },
    },
    select: {
      id: true,
      username: true,
      name: true,
      avatar: true,
      bio: true,
      country: true,
      createdAt: true,
      verificationStatus: true,
      instagramUrl: true,
      facebookUrl: true,
      xUrl: true,
      linkedinUrl: true,
      _count: {
        select: {
          bookings: { where: { status: "COMPLETED" } },
          reviewsGiven: true,
        },
      },
    },
  });

  if (!tourist) {
    notFound();
  }

  if (tourist.username && id !== tourist.username) {
    redirect(`/tourists/${tourist.username}`);
  }

  const isVerified = tourist.verificationStatus === "APPROVED";

  return (
    <div className="min-h-screen bg-dark-50 flex flex-col justify-between relative overflow-x-hidden">
      {/* Top BG.webp Backdrop anchored to very top behind Navbar */}
      <div
        aria-hidden="true"
        className="absolute top-0 left-0 right-0 h-44 sm:h-56 overflow-hidden pointer-events-none select-none z-0"
      >
        <img
          src="/assets/BG.webp"
          alt=""
          className="w-full h-full object-cover object-center -scale-x-100 opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-900/15 via-white/80 via-55% to-dark-50" />
      </div>

      <div className="relative z-10">
        <Navbar />

        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
          {/* Breadcrumbs */}
          <nav className="flex items-center gap-2 text-xs sm:text-sm text-dark-500">
            <Link href="/" className="hover:text-primary">
              Home
            </Link>
            <span>/</span>
            <span>Tourists</span>
            <span>/</span>
            <span className="text-dark-900 font-semibold">{tourist.name}</span>
          </nav>

          {/* Tourist Hero Profile Card */}
          <div className="card p-6 sm:p-8 bg-white border border-dark-100 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
                <div className="relative">
                  <div className="w-24 h-24 rounded-3xl bg-primary/10 flex items-center justify-center text-primary text-3xl font-extrabold shadow-md overflow-hidden border-2 border-white">
                    {tourist.avatar ? (
                      <img
                        src={tourist.avatar}
                        alt={tourist.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      tourist.name[0]?.toUpperCase() || "T"
                    )}
                  </div>
                  {isVerified && (
                    <span
                      className="absolute -bottom-1.5 -right-1.5 w-7 h-7 bg-emerald-500 text-white rounded-full flex items-center justify-center text-xs font-bold border-2 border-white shadow-sm"
                      title="Verified Traveler"
                    >
                      ✓
                    </span>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="text-2xl sm:text-3xl font-black text-dark-900">
                      {tourist.name}
                    </h1>
                    {isVerified && (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                        Verified Traveler
                      </span>
                    )}
                  </div>

                  <p className="text-sm text-dark-500 flex flex-wrap items-center gap-2 font-medium">
                    <span className="inline-flex items-center gap-1">
                      <Globe className="w-3.5 h-3.5 text-dark-400" />
                      {tourist.country || "Global Traveler"}{" "}
                      {tourist.country ? getCountryFlag(tourist.country) : ""}
                    </span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-dark-400" />
                      Joined{" "}
                      {new Date(tourist.createdAt).toLocaleDateString("en-US", {
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-semibold text-dark-600">
                    <span>{tourist._count.bookings} Completed Tours</span>
                    <span>•</span>
                    <span>{tourist._count.reviewsGiven} Reviews Written</span>
                  </div>
                </div>
              </div>

              <Link
                href="/explore"
                className="btn-primary text-xs sm:text-sm px-4 py-2.5 rounded-xl inline-flex items-center justify-center gap-2 font-bold shadow-sm self-start sm:self-center"
              >
                <MessageSquare className="w-4 h-4" /> Explore Tours
              </Link>
            </div>

            <div className="pt-6 border-t border-dark-100 space-y-4">
              <div>
                <h2 className="text-xs font-bold text-dark-900 uppercase tracking-wider mb-2">
                  About
                </h2>
                <p className="text-sm text-dark-600 leading-relaxed whitespace-pre-line">
                  {tourist.bio ||
                    `${tourist.name} is an explorer on GuideBloc discovering local experiences around the world.`}
                </p>
              </div>

              <SocialLinksBadges
                instagramUrl={tourist.instagramUrl}
                facebookUrl={tourist.facebookUrl}
                xUrl={tourist.xUrl}
                linkedinUrl={tourist.linkedinUrl}
              />
            </div>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
}
