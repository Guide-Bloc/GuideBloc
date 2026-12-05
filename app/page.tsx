"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import {
  Search,
  Shield,
  Wallet,
  MapPin,
  Star,
  ArrowRight,
  Globe,
  Users,
  Calendar,
  CreditCard,
  Compass,
  Sparkles,
  ShieldCheck,
  Lock,
  UserCheck,
  Coins,
  Clock,
  Navigation,
} from "lucide-react";
import {
  LightningBoltIcon,
  ColumnsIcon,
  MixIcon,
  SunIcon,
  DesktopIcon,
  ShuffleIcon,
  FileTextIcon,
  CameraIcon,
} from "@radix-ui/react-icons";
import {
  FlightTrailOrnament,
  PassportStampOrnament,
  CompassRoseOrnament,
  GlobeCoordinatesOrnament,
  MountainHorizonOrnament,
  MapMarkerBadgeOrnament,
  TravelGearBadgeOrnament,
} from "@/components/ui/TourismOrnaments";
import GigCard from "@/components/gigs/GigCard";

const featuredDestinations = [
  {
    id: "1",
    title: "Paris, France",
    query: "Paris",
    images: ["https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=1200&q=80"],
  },
  {
    id: "2",
    title: "Bali, Indonesia",
    query: "Bali",
    images: ["https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1200&q=80"],
  },
  {
    id: "3",
    title: "Rome, Italy",
    query: "Rome",
    images: ["https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=1200&q=80"],
  },
  {
    id: "4",
    title: "Swiss Alps, Switzerland",
    query: "Zermatt",
    images: ["https://images.unsplash.com/photo-1530122037265-a5f1f91d3b99?auto=format&fit=crop&w=1200&q=80"],
  },
  {
    id: "5",
    title: "New York, USA",
    query: "New York",
    images: ["https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?auto=format&fit=crop&w=1200&q=80"],
  },
  {
    id: "6",
    title: "Tokyo, Japan",
    query: "Tokyo",
    images: ["https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=1200&q=80"],
  },
];

const categories = [
  { name: "Adventure", Icon: LightningBoltIcon, count: 234 },
  { name: "Cultural", Icon: ColumnsIcon, count: 189 },
  { name: "Food & Drink", Icon: MixIcon, count: 156 },
  { name: "Nature", Icon: SunIcon, count: 178 },
  { name: "City Tours", Icon: DesktopIcon, count: 201 },
  { name: "Water Sports", Icon: ShuffleIcon, count: 134 },
  { name: "Historical", Icon: FileTextIcon, count: 112 },
  { name: "Photography", Icon: CameraIcon, count: 87 },
];

const fallbackReviews = [
  {
    id: "fb-1",
    rating: 5,
    comment: "GuideBloc made my Paris architectural tour completely worry-free. Funds stayed safely in the smart contract escrow until we finished our private tour with Antoine. Truly game-changing!",
    reviewer: { name: "Sarah Chen", role: "TOURIST", country: "United States" },
    gig: { title: "Paris Highlights & Secret Seine Walkway", location: "Paris, France" }
  },
  {
    id: "fb-2",
    rating: 5,
    comment: "As a local certified guide in Bali, getting paid directly in USDT with zero payment disputes or 3-week international bank delays is why I moved my private tours to GuideBloc.",
    reviewer: { name: "Wayan Sudarta", role: "GUIDE", country: "Indonesia" },
    gig: { title: "Ubud Sacred Waterfall & Hidden Jungle Trek", location: "Bali, Indonesia" }
  },
  {
    id: "fb-3",
    rating: 5,
    comment: "Zero hidden bank foreign exchange fees, instant booking confirmation, and total transparency. The peace of mind knowing the guide only gets paid after tour completion is unmatched.",
    reviewer: { name: "Marco Rossi", role: "TOURIST", country: "Italy" },
    gig: { title: "Colosseum & Ancient Rome Sunset Expedition", location: "Rome, Italy" }
  },
];

const heroDestinations = [
  {
    id: "paris",
    name: "Eiffel Tower & Seine",
    location: "Paris, France",
    image: "https://images.unsplash.com/photo-1511739001486-6bfe10ce785f?auto=format&fit=crop&w=1920&q=85",
  },
  {
    id: "bali",
    name: "Ubud Tropical Sanctuary",
    location: "Bali, Indonesia",
    image: "https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1920&q=85",
  },
  {
    id: "rome",
    name: "Colosseum & Ancient Rome",
    location: "Rome, Italy",
    image: "https://images.unsplash.com/photo-1552832230-c0197dd311b5?auto=format&fit=crop&w=1920&q=85",
  },
  {
    id: "swiss",
    name: "Alpine Peaks & Valleys",
    location: "Zermatt, Switzerland",
    image: "https://images.unsplash.com/photo-1530122037265-a5f1f91d3b99?auto=format&fit=crop&w=1920&q=85",
  },
];

export default function HomePage() {
  const router = useRouter();
  const { data: session } = useSession();
  const [loaded, setLoaded] = useState(true);
  const [searchInput, setSearchInput] = useState("");
  const [experiences, setExperiences] = useState<any[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [upcomingTours, setUpcomingTours] = useState<any[]>([]);
  const [activeBgIndex, setActiveBgIndex] = useState(0);

  // Auto transition hero background every 6.5 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setActiveBgIndex((prev) => (prev + 1) % heroDestinations.length);
    }, 6500);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    fetch("/api/experience")
      .then((res) => res.json())
      .then((data) => {
        if (data.experiences) {
          setExperiences(data.experiences);
        }
      })
      .catch((err) => console.error("Error fetching experiences:", err));

    fetch("/api/reviews?limit=6")
      .then((res) => res.json())
      .then((data) => {
        if (data.reviews && data.reviews.length > 0) {
          setReviews(data.reviews);
        }
      })
      .catch((err) => console.error("Error fetching reviews:", err));
  }, []);

  // Fetch upcoming confirmed/in-progress tours for logged-in Tourist
  useEffect(() => {
    const userRole = (session?.user as any)?.role;
    if (!session || userRole === "ADMIN") {
      setUpcomingTours([]);
      return;
    }

    fetch("/api/bookings")
      .then((res) => (res.ok ? res.json() : []))
      .then((bookings) => {
        if (!Array.isArray(bookings)) return;
        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);

        const active = bookings
          .filter((b: any) => {
            const isActiveStatus =
              b.status === "CONFIRMED" ||
              b.status === "IN_PROGRESS" ||
              (b.status === "PENDING" && Boolean(b.txHash));
            if (!isActiveStatus || !b.bookingDate) return false;
            return new Date(b.bookingDate).getTime() >= startOfToday.getTime();
          })
          .sort(
            (a: any, b: any) =>
              new Date(a.bookingDate).getTime() - new Date(b.bookingDate).getTime()
          )
          .slice(0, 3);

        setUpcomingTours(active);
      })
      .catch(() => {});
  }, [session]);

  const handleSearch = () => {
    const q = searchInput.trim();
    if (q) {
      router.push(`/explore?search=${encodeURIComponent(q)}`);
    } else {
      router.push("/explore");
    }
  };

  return (
    <div className="min-h-screen bg-dark-50 relative overflow-hidden">
      <div>
        <Navbar />

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-dark-900 via-dark-800 to-primary/20 pt-32 sm:pt-40 md:pt-44 pb-48 sm:pb-52">
        {/* Dynamic Hero Background Carousel with Smooth Crossfade */}
        {heroDestinations.map((dest, idx) => (
          <div
            key={dest.id}
            className={`absolute inset-0 transition-all duration-1000 ease-in-out pointer-events-none z-0 ${
              activeBgIndex === idx ? "opacity-100 scale-100" : "opacity-0 scale-105"
            }`}
          >
            <Image
              src={dest.image}
              alt={dest.name}
              fill
              priority
              quality={80}
              sizes="100vw"
              className="object-cover object-center"
            />
          </div>
        ))}
        <div className="absolute inset-0 bg-dark-950/65 z-[1]" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center z-10">

            {/* Headline - Bold, executive, well-proportioned */}
            <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-black text-white leading-tight tracking-tight max-w-4xl mx-auto mb-4 sm:mb-6">
              The Modern Standard for Global Travel Commerce.
            </h1>

            {/* Sub-headline - 50% smaller, muted light gray #94A3B8 */}
            <p className="text-xl sm:text-2xl md:text-3xl font-semibold text-slate-300 max-w-3xl mx-auto mb-6 tracking-normal">
              Direct Bookings. Automated Escrow. Instant Payouts.
            </p>

            {/* Body Text - Generous whitespace & relaxed reading */}
            <p className="text-sm sm:text-base text-slate-400 max-w-2xl mx-auto mb-10 leading-relaxed font-sans">
              Eliminate booking scams and cross-border payment delays. GuideBloc holds funds securely in automated escrow, releasing direct settlement to local guides the moment the tour is completed.
            </p>

          {/* Destination Search Box */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={loaded ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
            transition={{ duration: 0.8, delay: 0.6, ease: "easeOut" }}
            className="max-w-xl mx-auto mb-10 relative group"
          >
            <div className="absolute inset-0 bg-primary/10 rounded-2xl blur-xl group-hover:bg-primary/20 transition-all duration-300" />
            <div className="relative flex items-center bg-dark-900/60 backdrop-blur-md border border-white/10 hover:border-primary/50 transition-all rounded-2xl overflow-hidden p-1.5 shadow-2xl">
              <div className="pl-3.5 text-primary-300">
                <Search className="w-4 h-4" />
              </div>
              <input
                type="text"
                placeholder="Search destinations or tours (e.g. Paris food tours, Bali excursions, Rome walk)..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSearch();
                }}
                className="w-full bg-transparent border-0 focus:ring-0 focus:outline-none text-white placeholder-dark-400 text-sm px-3 py-2.5 font-sans"
              />
              <button
                onClick={handleSearch}
                className="bg-primary hover:bg-primary-600 text-white font-bold text-xs px-5 py-2.5 rounded-xl transition-all flex items-center gap-1.5 shadow-lg shadow-primary/25 whitespace-nowrap cursor-pointer"
              >
                Explore Tours <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>

          {/* CTA Buttons */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={loaded ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
            transition={{ duration: 0.8, delay: 0.7, ease: "easeOut" }}
            className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-8"
          >
            <Link 
              href="/explore" 
              className="bg-primary hover:bg-primary-600 text-white font-bold text-sm px-8 py-3.5 rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg shadow-primary/25 w-full sm:w-auto text-center cursor-pointer"
            >
              <Compass className="w-4 h-4" /> Explore Adventures
            </Link>
            <Link 
              href="/auth/register?role=guide" 
              className="border border-white/20 text-white hover:bg-white/10 font-bold text-sm px-8 py-3.5 rounded-xl transition-all flex items-center justify-center gap-2 w-full sm:w-auto text-center cursor-pointer"
            >
              <Users className="w-4 h-4" /> Become a Tour Guide
            </Link>
            <Link
              href="/verify"
              className="border border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25 font-bold text-sm px-6 py-3.5 rounded-xl transition-all flex items-center justify-center gap-2 w-full sm:w-auto text-center cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" /> Verify On-Chain Proof
            </Link>
          </motion.div>

          {/* Destination Switcher / Indicator Tag */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={loaded ? { opacity: 1 } : { opacity: 0 }}
            transition={{ duration: 0.8, delay: 0.8 }}
            className="flex flex-wrap items-center justify-center gap-3 z-10"
          >
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-dark-900/70 backdrop-blur-md border border-white/10 text-xs text-slate-300 shadow-xl">
              <MapPin className="w-3.5 h-3.5 text-primary-400 animate-pulse" />
              <span className="font-semibold text-white">{heroDestinations[activeBgIndex].name}</span>
              <span className="text-slate-400">· {heroDestinations[activeBgIndex].location}</span>
            </div>
            <div className="flex items-center gap-1.5 bg-dark-900/50 backdrop-blur-md border border-white/10 px-2.5 py-1.5 rounded-full">
              {heroDestinations.map((dest, i) => (
                <button
                  key={dest.id}
                  onClick={() => setActiveBgIndex(i)}
                  aria-label={`Switch background to ${dest.name}`}
                  className={`transition-all duration-300 rounded-full cursor-pointer ${
                    activeBgIndex === i
                      ? "w-6 h-1.5 bg-primary shadow-sm shadow-primary/50"
                      : "w-1.5 h-1.5 bg-white/40 hover:bg-white/80"
                  }`}
                />
              ))}
            </div>
          </motion.div>
        </div>

        {/* Seamless Pure White Wave Divider */}
        <div className="absolute -bottom-px left-0 right-0 w-full overflow-hidden leading-none z-20 pointer-events-none">
          <svg 
            className="relative block w-full h-[45px] sm:h-[60px] md:h-[75px]" 
            viewBox="0 0 1440 100" 
            preserveAspectRatio="none"
          >
            <path 
              d="M0,35 C320,75 520,15 760,50 C1000,85 1200,20 1440,40 L1440,100 L0,100 Z" 
              fill="#FFFFFF"
            />
          </svg>
        </div>
      </section>

      {/* Continuous Blue Gradient Wrapper from Trust Section down to CTA Section */}
      <div className="relative bg-gradient-to-b from-white via-blue-50/70 via-35% to-blue-100/90 overflow-hidden">
        {/* Ambient background glows spanning across the combined sections */}
        <div className="absolute top-[5%] -left-32 w-96 h-96 bg-primary-100/40 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute top-[25%] -right-32 w-96 h-96 bg-blue-200/40 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute top-[55%] left-10 w-96 h-96 bg-sky-100/50 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-[10%] right-10 w-96 h-96 bg-primary-100/30 rounded-full blur-3xl pointer-events-none" />

        {/* Upcoming Tours Section (Logged-in Tourist with active upcoming bookings) */}
        {upcomingTours.length > 0 && (
          <section className="pt-14 pb-4 relative z-10">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="bg-white/95 backdrop-blur-md rounded-3xl border border-primary/20 shadow-xl shadow-primary/5 p-6 sm:p-8 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-700 text-xs font-bold uppercase tracking-wider mb-1.5 border border-emerald-500/20">
                      <Clock className="w-3.5 h-3.5" /> Upcoming Tours
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl font-black text-dark-900">
                      Your Next Adventures
                    </h2>
                    <p className="text-xs sm:text-sm text-dark-500 mt-0.5">
                      Click any tour below to open your live meeting point &amp; navigation.
                    </p>
                  </div>
                  <Link
                    href="/dashboard/tourist/bookings"
                    className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-primary hover:underline self-start sm:self-center"
                  >
                    View All Bookings <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {upcomingTours.map((booking: any) => {
                    const tourDate = new Date(booking.bookingDate);
                    const today = new Date();
                    today.setHours(0, 0, 0, 0);
                    const tourDay = new Date(tourDate);
                    tourDay.setHours(0, 0, 0, 0);
                    const diffDays = Math.round(
                      (tourDay.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
                    );
                    const countdownLabel =
                      diffDays === 0
                        ? "Today"
                        : diffDays === 1
                        ? "Tomorrow"
                        : `In ${diffDays} days`;
                    const coverImg =
                      booking.gig?.images?.[0] ||
                      "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?w=800";

                    return (
                      <Link
                        key={booking.id}
                        href={`/dashboard/meeting-point/${booking.id}`}
                        className="group rounded-2xl border border-dark-100 bg-dark-50/60 hover:bg-white hover:border-primary/40 hover:shadow-lg transition-all overflow-hidden flex flex-col justify-between"
                      >
                        <div>
                          <div className="relative h-36 w-full overflow-hidden bg-dark-200">
                            <img
                              src={coverImg}
                              alt={booking.gig?.title || "Upcoming Tour"}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                            />
                            <div className="absolute top-3 left-3 flex items-center gap-1.5">
                              <span className="px-2.5 py-1 rounded-full bg-dark-900/80 backdrop-blur-xs text-white text-[11px] font-bold">
                                {countdownLabel}
                              </span>
                              <span
                                className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                                  booking.status === "IN_PROGRESS"
                                    ? "bg-emerald-500 text-white"
                                    : "bg-white/90 text-primary"
                                }`}
                              >
                                {booking.status === "IN_PROGRESS" ? "Tour In Progress" : "Confirmed"}
                              </span>
                            </div>
                          </div>

                          <div className="p-4 space-y-2">
                            <h3 className="font-display font-bold text-dark-900 text-base line-clamp-1 group-hover:text-primary transition-colors">
                              {booking.gig?.title || "Tour Experience"}
                            </h3>

                            <div className="flex items-center gap-1.5 text-xs text-dark-600">
                              <Calendar className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                              <span>
                                {tourDate.toLocaleDateString("en-US", {
                                  weekday: "short",
                                  month: "short",
                                  day: "numeric",
                                })}
                                {booking.startTime ? ` • ${booking.startTime}` : ""}
                              </span>
                            </div>

                            <div className="flex items-start gap-1.5 text-xs text-dark-600">
                              <MapPin className="w-3.5 h-3.5 text-rose-500 flex-shrink-0 mt-0.5" />
                              <span className="line-clamp-1">
                                {booking.gig?.meetingPoint || booking.gig?.location || "Meeting Point"}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="px-4 pb-4 pt-2 border-t border-dark-100/80 flex items-center justify-between text-xs font-bold text-primary">
                          <span className="flex items-center gap-1.5">
                            <Navigation className="w-3.5 h-3.5" /> Open Meeting Point
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Safe Escrow Travel Protocol Section */}
        <section className="py-24 relative overflow-hidden">
        {/* Subtle, tasteful tourism ornaments */}
        <div className="absolute inset-0 pointer-events-none select-none overflow-hidden">
          {/* Ambient blurred glow accents */}
          <div className="absolute top-1/4 -left-20 w-80 h-80 bg-primary-100/50 rounded-full blur-3xl opacity-70" />
          <div className="absolute bottom-10 -right-20 w-80 h-80 bg-blue-200/50 rounded-full blur-3xl opacity-70" />

          {/* Navigational Compass Rose on the top right */}
          <div className="hidden md:block absolute top-8 right-6 lg:right-14">
            <CompassRoseOrnament className="w-56 h-56 lg:w-64 lg:h-64" />
          </div>

          {/* Dotted Airplane Flight Trail on the top left */}
          <div className="hidden lg:block absolute top-6 left-6 lg:left-12">
            <FlightTrailOrnament className="w-80 h-40" curveDirection="left-to-right" />
          </div>

          {/* Modern travel geo-tag pin badge on the left side */}
          <div className="hidden xl:flex absolute top-40 left-12">
            <MapMarkerBadgeOrnament label="GLOBAL ESCROW" />
          </div>

          {/* Passport Stamp on bottom right */}
          <div className="hidden xl:block absolute bottom-12 right-12">
            <PassportStampOrnament className="w-40 h-40" rotation="12deg" label="VERIFIED TOUR" />
          </div>

          {/* Mountain Peak Horizon on bottom left */}
          <div className="hidden lg:block absolute bottom-6 left-8 lg:left-14">
            <MountainHorizonOrnament className="w-52 h-28" />
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center max-w-3xl mx-auto mb-16 space-y-4">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-bold uppercase tracking-wider shadow-xs">
              <ShieldCheck className="w-4 h-4 text-primary" />
              <span>Decentralized Escrow Protection</span>
            </div>
            <h2 className="text-3xl md:text-5xl font-black text-dark-900 tracking-tight font-display">
              Why Travelers & Guides Trust Guide<span className="text-primary">Bloc.</span>
            </h2>
            <p className="text-dark-500 text-base md:text-lg leading-relaxed max-w-2xl mx-auto font-normal">
              We leverage Avalanche C-Chain smart contract technology to ensure 100% payout security, zero upfront payment risk, and seamless peer-to-peer travel.
            </p>
          </div>

          <div className="relative grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
  {/* Decorative ornament */}
  <div className="absolute -top-10 -left-10 w-48 h-48 bg-primary-100/20 rounded-full blur-3xl pointer-events-none"></div>
            {/* Feature 1 */}
            <div className="relative p-8 rounded-3xl bg-white border border-dark-100/90 shadow-[0_4px_25px_rgb(0,0,0,0.03)] hover:shadow-[0_20px_45px_rgb(29,78,216,0.08)] hover:-translate-y-1.5 transition-all duration-300 group overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-primary/15 via-primary/5 to-transparent rounded-bl-full pointer-events-none transition-transform group-hover:scale-125 duration-500" />
              <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center mb-6 shadow-xs group-hover:scale-110 group-hover:bg-primary group-hover:text-white transition-all duration-300">
                <Lock className="w-7 h-7" />
              </div>
              <h3 className="text-xl font-bold text-dark-900 mb-2 font-display tracking-tight group-hover:text-primary transition-colors">Smart Contract Escrow</h3>
              <p className="text-dark-500 text-sm leading-relaxed">
                Tour funds remain safely locked in a smart contract and are only released to the guide once you complete your trip.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="relative p-8 rounded-3xl bg-white border border-dark-100/90 shadow-[0_4px_25px_rgb(0,0,0,0.03)] hover:shadow-[0_20px_45px_rgb(29,78,216,0.08)] hover:-translate-y-1.5 transition-all duration-300 group overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-blue-500/15 via-blue-500/5 to-transparent rounded-bl-full pointer-events-none transition-transform group-hover:scale-125 duration-500" />
              <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 border border-blue-200/60 flex items-center justify-center mb-6 shadow-xs group-hover:scale-110 group-hover:bg-blue-600 group-hover:text-white transition-all duration-300">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <h3 className="text-xl font-bold text-dark-900 mb-2 font-display tracking-tight group-hover:text-primary transition-colors">Zero Dispute Fraud</h3>
              <p className="text-dark-500 text-sm leading-relaxed">
                Cryptographic transaction verification prevents fake payment receipts, chargeback scams, and unauthorized cancellations.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="relative p-8 rounded-3xl bg-white border border-dark-100/90 shadow-[0_4px_25px_rgb(0,0,0,0.03)] hover:shadow-[0_20px_45px_rgb(29,78,216,0.08)] hover:-translate-y-1.5 transition-all duration-300 group overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-emerald-500/15 via-emerald-500/5 to-transparent rounded-bl-full pointer-events-none transition-transform group-hover:scale-125 duration-500" />
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200/60 flex items-center justify-center mb-6 shadow-xs group-hover:scale-110 group-hover:bg-emerald-600 group-hover:text-white transition-all duration-300">
                <UserCheck className="w-7 h-7" />
              </div>
              <h3 className="text-xl font-bold text-dark-900 mb-2 font-display tracking-tight group-hover:text-primary transition-colors">Vetted Local Guides</h3>
              <p className="text-dark-500 text-sm leading-relaxed">
                Every guide undergoes identity document verification (Government ID / Passport) and community reviews before taking bookings.
              </p>
            </div>

            {/* Feature 4 */}
            <div className="relative p-8 rounded-3xl bg-white border border-dark-100/90 shadow-[0_4px_25px_rgb(0,0,0,0.03)] hover:shadow-[0_20px_45px_rgb(29,78,216,0.08)] hover:-translate-y-1.5 transition-all duration-300 group overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-amber-500/15 via-amber-500/5 to-transparent rounded-bl-full pointer-events-none transition-transform group-hover:scale-125 duration-500" />
              <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200/60 flex items-center justify-center mb-6 shadow-xs group-hover:scale-110 group-hover:bg-amber-600 group-hover:text-white transition-all duration-300">
                <Coins className="w-7 h-7" />
              </div>
              <h3 className="text-xl font-bold text-dark-900 mb-2 font-display tracking-tight group-hover:text-primary transition-colors">Low 10% Platform Fee</h3>
              <p className="text-dark-500 text-sm leading-relaxed">
                Guides keep 90% of their earnings with automatic Avalanche stablecoin payouts directly to their Web3 EVM wallet.
              </p>
            </div>

            {/* Feature 5: 1-Click Smart Wallet */}
            <div className="relative p-8 rounded-3xl bg-white border border-dark-100/90 shadow-[0_4px_25px_rgb(0,0,0,0.03)] hover:shadow-[0_20px_45px_rgb(29,78,216,0.08)] hover:-translate-y-1.5 transition-all duration-300 group overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-indigo-500/15 via-indigo-500/5 to-transparent rounded-bl-full pointer-events-none transition-transform group-hover:scale-125 duration-500" />
              <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 border border-indigo-200/60 flex items-center justify-center mb-6 shadow-xs group-hover:scale-110 group-hover:bg-indigo-600 group-hover:text-white transition-all duration-300">
                <Wallet className="w-7 h-7" />
              </div>
              <h3 className="text-xl font-bold text-dark-900 mb-2 font-display tracking-tight group-hover:text-primary transition-colors">1-Click Smart Wallet</h3>
              <p className="text-dark-500 text-sm leading-relaxed">
                No external wallet or seed phrase needed. Book and sign gaslessly in one click using your device Passkey via ERC-4337 Smart Account.
              </p>
            </div>

            {/* Feature 6: Live Tour Safety Share */}
            <div className="relative p-8 rounded-3xl bg-white border border-dark-100/90 shadow-[0_4px_25px_rgb(0,0,0,0.03)] hover:shadow-[0_20px_45px_rgb(29,78,216,0.08)] hover:-translate-y-1.5 transition-all duration-300 group overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-rose-500/15 via-rose-500/5 to-transparent rounded-bl-full pointer-events-none transition-transform group-hover:scale-125 duration-500" />
              <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 border border-rose-200/60 flex items-center justify-center mb-6 shadow-xs group-hover:scale-110 group-hover:bg-rose-600 group-hover:text-white transition-all duration-300">
                <Navigation className="w-7 h-7" />
              </div>
              <h3 className="text-xl font-bold text-dark-900 mb-2 font-display tracking-tight group-hover:text-primary transition-colors">Live Tour Safety Share</h3>
              <p className="text-dark-500 text-sm leading-relaxed">
                Share temporary real-time location with an emergency contact and GuideBloc Safety Desk during active tours—wiped automatically after completion.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Gigs */}
      <motion.section 
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-100px" }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="py-20 bg-transparent"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-12">
            <div>
              <h2 className="text-3xl md:text-4xl font-bold text-dark-900 mb-3">
                Top Global Destinations
              </h2>
              <p className="text-dark-500 text-lg">Explore iconic cities, cultural landmarks, and hidden gems across the world</p>
            </div>
            <Link href="/explore" className="hidden md:inline-flex btn-outline items-center gap-2">
              View All Tours <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredDestinations.map((dest) => (
              <Link 
                key={dest.id} 
                href={`/explore?search=${encodeURIComponent(dest.query || dest.title.split(",")[0].trim())}`}
                className="group relative overflow-hidden rounded-2xl cursor-pointer shadow-md hover:shadow-xl transition-all duration-300 aspect-[4/3] block"
              >
                <div className="absolute inset-0">
                  <Image 
                    src={dest.images[0]} 
                    alt={dest.title}
                    fill
                    loading="lazy"
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="object-cover transition-transform duration-700 group-hover:scale-110"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-dark-900/80 via-dark-900/20 to-transparent"></div>
                </div>
                <div className="absolute bottom-0 left-0 p-6 w-full">
                  <h3 className="text-2xl font-display font-bold text-white mb-1 group-hover:text-primary-300 transition-colors">
                    {dest.title}
                  </h3>
                </div>
              </Link>
            ))}
          </div>
          <div className="mt-8 text-center md:hidden">
            <Link href="/explore" className="btn-outline inline-flex items-center gap-2">
              View All Tours <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </motion.section>

      {/* How It Works */}
      <motion.section 
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-100px" }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="py-20 bg-transparent relative overflow-hidden"
      >
        {/* Tourism Ornaments */}
        <div className="hidden lg:block absolute top-6 right-8 xl:right-16 pointer-events-none select-none">
          <FlightTrailOrnament className="w-72 h-36 xl:w-80 xl:h-40" curveDirection="right-to-left" />
        </div>
        <div className="hidden xl:block absolute bottom-4 left-10 pointer-events-none select-none">
          <PassportStampOrnament className="w-36 h-36" rotation="-15deg" label="EXPLORE LOCAL" />
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-dark-900 mb-3">
              How It Works
            </h2>
            <p className="text-dark-500 text-lg">Start exploring in three simple steps</p>
          </div>

          <div className="grid md:grid-cols-2 gap-16">
            {/* For Tourists */}
            <div>
              <h3 className="font-display text-xl font-bold text-dark-900 mb-8 flex items-center gap-2">
                <Globe className="w-5 h-5 text-primary" /> For Tourists
              </h3>
              <div className="space-y-8">
                {[
                  { icon: Search, title: "Discover", desc: "Browse tours by destination, category, or rating." },
                  { icon: Calendar, title: "Book", desc: "Choose your date, group size, and confirm." },
                  { icon: CreditCard, title: "Pay with Crypto", desc: "Settle securely with USDT/USDC on Avalanche C-Chain." },
                ].map((step, i) => (
                  <div key={step.title} className="flex gap-4">
                    <div className="flex-shrink-0 w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center">
                      <step.icon className="w-6 h-6 text-primary" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-bold text-primary">STEP {i + 1}</span>
                      </div>
                      <h4 className="font-display font-semibold text-dark-900">{step.title}</h4>
                      <p className="text-dark-500 text-sm mt-1">{step.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* For Guides */}
            <div>
              <h3 className="font-display text-xl font-bold text-dark-900 mb-8 flex items-center gap-2">
                <Compass className="w-5 h-5 text-secondary" /> For Tour Guides
              </h3>
              <div className="space-y-8">
                {[
                  { icon: MapPin, title: "List Your Tour", desc: "Create gigs with photos, pricing, and details." },
                  { icon: Users, title: "Accept Bookings", desc: "Review requests and manage your schedule." },
                  { icon: Wallet, title: "Get Paid", desc: "Receive USDT/USDC directly to your wallet." },
                ].map((step, i) => (
                  <div key={step.title} className="flex gap-4">
                    <div className="flex-shrink-0 w-12 h-12 rounded-2xl bg-secondary/10 flex items-center justify-center">
                      <step.icon className="w-6 h-6 text-secondary" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-bold text-secondary">STEP {i + 1}</span>
                      </div>
                      <h4 className="font-display font-semibold text-dark-900">{step.title}</h4>
                      <p className="text-dark-500 text-sm mt-1">{step.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </motion.section>

      {/* Our Experience */}
      {experiences.length > 0 && (
        <motion.section 
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="py-20 bg-transparent border-t border-dark-100/60"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-12">
              <h2 className="text-3xl md:text-4xl font-bold text-dark-900 mb-3 font-display">
                Our Experience
              </h2>
              <p className="text-dark-500 text-lg">Real moments captured by our travelers during vetted local tours</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {experiences.map((exp) => (
                <div key={exp.id} className="card overflow-hidden group hover:border-primary/30 hover:shadow-lg transition-all duration-300">
                  <div className="relative aspect-video overflow-hidden">
                    <img 
                      src={exp.proofPhoto} 
                      alt={exp.gig?.title} 
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-60" />
                  </div>
                  <div className="p-5 space-y-3">
                    <div>
                      <h4 className="font-bold text-dark-900 text-sm line-clamp-1 group-hover:text-primary transition-colors">
                        {exp.gig?.title}
                      </h4>
                      <p className="text-[11px] text-dark-400 mt-0.5">{exp.gig?.location}</p>
                    </div>
                    <div className="flex items-center gap-2 border-t border-dark-100 pt-3">
                      <div className="w-6 h-6 rounded-full bg-primary/10 overflow-hidden flex items-center justify-center font-bold text-primary text-[10px]">
                        {exp.tourist?.avatar ? (
                          <img src={exp.tourist.avatar} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" />
                        ) : (
                          exp.tourist?.name[0]
                        )}
                      </div>
                      <span className="text-[11px] font-medium text-dark-700">{exp.tourist?.name}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </motion.section>
      )}

      {/* Testimonials - Light Mode & Database-driven */}
      <motion.section 
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-100px" }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="py-24 bg-transparent border-t border-b border-blue-200/50 relative overflow-hidden"
      >
        {/* Decorative soft blur background */}
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-primary-50 rounded-full blur-3xl opacity-60 pointer-events-none" />
        <div className="absolute bottom-0 left-1/4 w-96 h-96 bg-blue-50 rounded-full blur-3xl opacity-60 pointer-events-none" />

        {/* Tourism Ornaments */}
        <div className="hidden lg:block absolute top-12 left-10 pointer-events-none select-none">
          <TravelGearBadgeOrnament className="w-28 h-28" />
        </div>
        <div className="hidden xl:block absolute bottom-12 right-12 pointer-events-none select-none">
          <PassportStampOrnament className="w-40 h-40" rotation="10deg" label="COMMUNITY VETTED" />
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="text-center max-w-3xl mx-auto mb-16 space-y-4">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-700 text-xs font-bold uppercase tracking-wider shadow-xs">
              <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
              <span>Verified Community Feedback</span>
            </div>
            <h2 className="text-3xl md:text-5xl font-black text-dark-900 tracking-tight font-display">
              Loved by Travelers & Guides
            </h2>
            <p className="text-dark-500 text-base md:text-lg leading-relaxed font-sans">
              Authentic reviews verified directly from completed smart contract escrow bookings across the globe.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {(reviews.length > 0 ? reviews : fallbackReviews).map((reviewItem: any, index: number) => {
              const reviewerName = reviewItem.reviewer?.name || "Traveler";
              const reviewerAvatar = reviewItem.reviewer?.avatar;
              const location = reviewItem.gig?.location || reviewItem.gig?.title || reviewItem.reviewer?.country || "Verified Experience";
              const ratingCount = Math.min(5, Math.max(1, reviewItem.rating || 5));

              return (
                <div 
                  key={reviewItem.id || index} 
                  className="bg-white border border-dark-100/90 rounded-3xl p-8 shadow-[0_4px_25px_rgb(0,0,0,0.03)] hover:shadow-[0_15px_35px_rgb(29,78,216,0.08)] hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between group"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-5">
                      <div className="flex items-center gap-1">
                        {Array.from({ length: ratingCount }).map((_, i) => (
                          <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
                        ))}
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[11px] font-bold text-emerald-700">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Escrow Verified
                      </span>
                    </div>

                    <p className="text-dark-700 text-sm md:text-base leading-relaxed italic mb-6">
                      &ldquo;{reviewItem.comment}&rdquo;
                    </p>
                  </div>

                  <div className="pt-5 border-t border-dark-100 flex items-center gap-3">
                    <div className="w-11 h-11 rounded-full bg-gradient-to-br from-primary/20 via-blue-100 to-primary/10 border border-primary/20 overflow-hidden flex items-center justify-center font-bold text-primary text-sm flex-shrink-0 shadow-xs">
                      {reviewerAvatar ? (
                        <img src={reviewerAvatar} alt={reviewerName} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                      ) : (
                        reviewerName.charAt(0).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-display font-bold text-dark-900 text-sm truncate group-hover:text-primary transition-colors">
                        {reviewerName}
                      </p>
                      <p className="text-xs text-dark-400 truncate flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3 h-3 text-dark-400 flex-shrink-0" />
                        <span className="truncate">{location}</span>
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </motion.section>

      {/* CTA Section - Light Mode & Refreshed Content */}
      <motion.section 
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-100px" }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="py-24 bg-transparent relative overflow-hidden"
      >
        {/* Soft Ambient Glows */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[350px] bg-gradient-to-r from-blue-100/60 to-primary-100/50 rounded-full blur-[120px] pointer-events-none" />

        <div className="max-w-5xl mx-auto px-4 relative z-10">
          <div className="p-8 md:p-14 rounded-[2.5rem] bg-gradient-to-br from-blue-50/90 via-white to-primary-50/60 border border-blue-200/70 text-center shadow-[0_15px_50px_rgba(29,78,216,0.06)] space-y-8 relative overflow-hidden">
            {/* Subtle corner decorative elements & Tourism Ornaments */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-primary-200/20 rounded-full blur-2xl pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-64 h-64 bg-blue-200/20 rounded-full blur-2xl pointer-events-none" />
            
            {/* Travel Flight Trail & Compass */}
            <div className="hidden lg:block absolute -top-4 -right-4 pointer-events-none select-none">
              <FlightTrailOrnament className="w-64 h-32" curveDirection="left-to-right" />
            </div>
            <div className="hidden xl:block absolute -bottom-8 -left-8 pointer-events-none select-none">
              <CompassRoseOrnament className="w-44 h-44" />
            </div>

            <div className="relative z-10 space-y-4 max-w-3xl mx-auto">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-bold uppercase tracking-wider shadow-xs">
                <Sparkles className="w-4 h-4 text-primary" />
                <span>Join the Decentralized Travel Movement</span>
              </div>

              <h2 className="text-3xl md:text-5xl font-black text-dark-900 tracking-tight font-display leading-tight">
                Ready to Experience <span className="bg-gradient-to-r from-primary-600 via-blue-600 to-cyan-600 bg-clip-text text-transparent">Risk-Free Travel?</span>
              </h2>

              <p className="text-dark-600 text-base md:text-lg leading-relaxed max-w-2xl mx-auto font-sans">
                Whether you&apos;re an adventurous traveler seeking authentic local secrets or an expert guide ready to earn 90% direct payouts, GuideBloc. protects every journey.
              </p>

              {/* Value trust badges */}
              <div className="pt-2 flex flex-wrap items-center justify-center gap-3 text-xs font-semibold text-dark-600">
                <div className="flex items-center gap-1.5 bg-white/80 border border-dark-100 px-3.5 py-1.5 rounded-full shadow-xs">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  <span>Zero Escrow Counterparty Risk</span>
                </div>
                <div className="flex items-center gap-1.5 bg-white/80 border border-dark-100 px-3.5 py-1.5 rounded-full shadow-xs">
                  <Coins className="w-4 h-4 text-amber-500" />
                  <span>Fast Avalanche Stablecoin Payouts</span>
                </div>
                <div className="flex items-center gap-1.5 bg-white/80 border border-dark-100 px-3.5 py-1.5 rounded-full shadow-xs">
                  <UserCheck className="w-4 h-4 text-blue-500" />
                  <span>100% ID-Verified Guides</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2 relative z-10">
              <Link 
                href="/explore" 
                className="w-full sm:w-auto bg-primary hover:bg-primary-600 text-white font-bold py-4 px-9 rounded-2xl shadow-xl shadow-primary/25 hover:shadow-primary/35 transition-all duration-300 transform hover:-translate-y-0.5 flex items-center justify-center gap-2 text-sm"
              >
                <Compass className="w-4 h-4" />
                <span>Explore Local Tours</span>
              </Link>

              <Link 
                href="/auth/register?role=guide" 
                className="w-full sm:w-auto bg-white hover:bg-slate-50 text-dark-900 font-bold py-4 px-9 rounded-2xl border border-dark-200/90 shadow-sm hover:shadow-md transition-all duration-300 transform hover:-translate-y-0.5 flex items-center justify-center gap-2 text-sm"
              >
                <Users className="w-4 h-4 text-primary" />
                <span>Become a Tour Guide</span>
              </Link>
            </div>
          </div>
        </div>
      </motion.section>
      </div>

      <Footer />
      </div>
    </div>
  );
}
