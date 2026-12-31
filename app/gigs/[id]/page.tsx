"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  MapPin, Clock, Users, Star, Globe, ChevronLeft, ChevronRight,
  Calendar, Shield, CheckCircle, XCircle, MessageSquare, X,
  CheckCircle2, Receipt, ArrowRight, CreditCard, ShieldCheck, User as UserIcon, 
  Plus, Loader2, AlertCircle, ArrowRightLeft, QrCode, Landmark, Copy, AlertTriangle, 
  Sparkles, Layers, Tag, Percent, Gift, Award, ChevronDown, ExternalLink, Check
} from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { formatCurrency, formatDate, getCountryFlag, cn } from "@/lib/utils";
import { CategoryIcon } from "@/components/icons/CategoryIcon";
import ReviewCard from "@/components/reviews/ReviewCard";
import GuideCalendarPicker from "@/components/booking/GuideCalendarPicker";
import { initiatePayment, SupportedWalletType } from "@/lib/crypto/payment";
import { toast } from "sonner";
import { useSession } from "next-auth/react";
import PaymentModal from "@/components/payment/PaymentModal";

export default function GigDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { data: session } = useSession();
  const [gig, setGig] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [currentImage, setCurrentImage] = useState(0);
  const [selectedPackageIndex, setSelectedPackageIndex] = useState(0);
  const [selectedAddOnIds, setSelectedAddOnIds] = useState<string[]>([]);
  
  // Dynamic Theme Detector State & MutationObserver Function
  const [isDarkTheme, setIsDarkTheme] = useState(false);

  useEffect(() => {
    const updateThemeState = () => {
      const hasDarkClass = document.documentElement.classList.contains("dark");
      setIsDarkTheme(hasDarkClass);
    };

    updateThemeState();

    const observer = new MutationObserver(updateThemeState);
    observer.observe(document.documentElement, { 
      attributes: true, 
      attributeFilter: ["class"] 
    });

    return () => observer.disconnect();
  }, []);

  // Function with IF / ELSE logic to compute exact badge style dynamically:
  const getBadgeStyle = () => {
    if (isDarkTheme) {
      // IF DARK MODE: Sleek Dark Slate Navy (#1e293b) + Bright Electric Cyan text (#38bdf8) + Cyan Border!
      return {
        backgroundColor: "#1e293b",
        color: "#38bdf8",
        border: "1px solid rgba(56, 189, 248, 0.4)",
        fontWeight: 700
      };
    } else {
      // IF LIGHT MODE: Soft Light Pastel Blue (#e8effe) + Electric Royal Blue text (#1d4ed8) + Thin Blue Border!
      return {
        backgroundColor: "#e8effe",
        color: "#1d4ed8",
        border: "1px solid #bfdbfe",
        fontWeight: 700
      };
    }
  };
  
  // Booking sidebar details
  const [bookingDate, setBookingDate] = useState("");
  const [bookingTime, setBookingTime] = useState("08:00 AM");
  const [groupSize, setGroupSize] = useState(1);
  const [timeMenuOpen, setTimeMenuOpen] = useState(false);
  const [groupMenuOpen, setGroupMenuOpen] = useState(false);

  const parseTimeSlotMinutes = (timeStr: string): number | null => {
    const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
    if (!match) return null;
    let hours = parseInt(match[1], 10);
    const minutes = parseInt(match[2], 10);
    const meridiem = match[3]?.toUpperCase();
    if (meridiem === "PM" && hours < 12) hours += 12;
    if (meridiem === "AM" && hours === 12) hours = 0;
    return hours * 60 + minutes;
  };

  const getAvailableTimeSlots = (selectedDate: string): string[] => {
    const rawSlots: string[] =
      gig?.availableTimes && gig.availableTimes.length > 0
        ? gig.availableTimes
        : ["08:00 AM", "10:00 AM", "01:00 PM", "04:00 PM"];

    if (!selectedDate) return rawSlots;

    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
      now.getDate()
    ).padStart(2, "0")}`;

    if (selectedDate !== todayStr) return rawSlots;

    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    return rawSlots.filter((slot) => {
      const slotMin = parseTimeSlotMinutes(slot);
      return slotMin === null || slotMin > nowMinutes;
    });
  };
  const [isBooking, setIsBooking] = useState(false);
  const [txHash, setTxHash] = useState("");
  
  // Modals visibility
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showWalletModal, setShowWalletModal] = useState(false);
  const [cardNumber, setCardNumber] = useState("");
  const [showAlchemyPayModal, setShowAlchemyPayModal] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Alchemy Pay destination wallet
  const [alchemypayWallet, setAlchemypayWallet] = useState("0x70997970C51812dc3A010C7d01b50e0d17dc79C8");
  const [showAlchemypayIframe, setShowAlchemypayIframe] = useState(false);

  // Passenger / Group Details
  const [showPassengerModal, setShowPassengerModal] = useState(false);
  const [passengerDetails, setPassengerDetails] = useState<any[]>([]);
  const [savedCompanions, setSavedCompanions] = useState<any[]>([]);
  const [currentBookingId, setCurrentBookingId] = useState<string | null>(null);
  const [cachedProfile, setCachedProfile] = useState<any>(null);

  useEffect(() => {
    if (session?.user) {
      fetch("/api/users/profile")
        .then(r => r.ok ? r.json() : null)
        .then(profile => {
          if (profile) {
            setCachedProfile(profile);
            setSavedCompanions(profile.savedMembers || []);
          }
        })
        .catch(() => {});
    }
  }, [session]);

  useEffect(() => {
    if (session?.user) {
      const addr = (session.user as any).walletAddress;
      if (addr) {
        setAlchemypayWallet(addr);
      }
    }
  }, [session]);

  useEffect(() => {
    fetchGig();
  }, [params.id]);

  useEffect(() => {
    if (!gig) return;
    const validSlots = getAvailableTimeSlots(bookingDate);
    if (validSlots.length === 0) {
      if (bookingTime !== "") setBookingTime("");
    } else if (!validSlots.includes(bookingTime)) {
      setBookingTime(validSlots[0]);
    }
  }, [bookingDate, gig]);

  // NOTE: Midtrans is not used. This platform is full crypto-only via escrow smart contract.
  // Midtrans script is intentionally NOT loaded.

  const fetchGig = async () => {
    try {
      const res = await fetch(`/api/gigs/${params.id}`, { cache: "no-store" });
      if (!res.ok) {
        setGig(null);
        return;
      }
      const data = await res.json();
      setGig(data);
      if (data?.title) {
        document.title = `${data.title} | GuideBloc.`;
      }
    } catch {
      setGig(null);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenPassengerModal = async () => {
    if (!session) {
      toast.error("Please sign in to book a tour");
      router.push(`/auth/login?callbackUrl=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    if (!bookingDate) {
      toast.error("Please select a date first");
      return;
    }

    const dayName = new Date(bookingDate).toLocaleDateString("en-US", { weekday: "long" });
    if (gig?.availableDays && gig.availableDays.length > 0 && !gig.availableDays.includes(dayName)) {
      toast.error(`The guide is not available on ${dayName}s. Please select from: ${gig.availableDays.join(", ")}`);
      return;
    }

    const populatePassengers = (profile: any) => {
      setSavedCompanions(profile.savedMembers || []);

      const list: any[] = [];
      list.push({
        isMainUser: true,
        title: profile.title || "Mr",
        name: profile.name || "",
        passportNumber: profile.passportNumber || "",
        idCardNumber: profile.idCardNumber || "",
        birthDate: profile.birthDate ? profile.birthDate.split("T")[0] : "",
        age: profile.age ? profile.age.toString() : "",
      });

      for (let i = 1; i < groupSize; i++) {
        list.push({
          isMainUser: false,
          title: "Mr",
          name: "",
          passportNumber: "",
          idCardNumber: "",
          birthDate: "",
          age: "",
          selectedCompanionId: "",
        });
      }

      setPassengerDetails(list);
      setShowPassengerModal(true);
    };

    if (cachedProfile) {
      populatePassengers(cachedProfile);
      return;
    }

    toast.loading("Loading passenger details...");
    try {
      const res = await fetch("/api/users/profile");
      if (res.ok) {
        const profile = await res.json();
        setCachedProfile(profile);
        populatePassengers(profile);
      } else {
        toast.error("Failed to load tourist profile");
      }
    } catch (err) {
      console.error(err);
      toast.error("Error loading passenger details");
    } finally {
      toast.dismiss();
    }
  };

  const handleSelectCompanion = (index: number, companionId: string) => {
    const updated = [...passengerDetails];
    if (companionId === "") {
      updated[index] = {
        ...updated[index],
        selectedCompanionId: "",
        title: "Mr",
        name: "",
        passportNumber: "",
        idCardNumber: "",
        birthDate: "",
        age: "",
      };
    } else {
      const companion = savedCompanions.find((c) => c.id === companionId);
      if (companion) {
        updated[index] = {
          ...updated[index],
          selectedCompanionId: companionId,
          title: companion.title || "Mr",
          name: companion.name || "",
          passportNumber: companion.passportNumber || "",
          idCardNumber: companion.idCardNumber || "",
          birthDate: companion.birthDate ? companion.birthDate.split("T")[0] : "",
          age: companion.age ? companion.age.toString() : "",
        };
      }
    }
    setPassengerDetails(updated);
  };

  const handlePassengerFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validations: Name must be entered. At least one of Passport or ID Card must be filled. Age & BirthDate must be entered.
    for (let i = 0; i < passengerDetails.length; i++) {
      const p = passengerDetails[i];
      const pName = i === 0 ? "You (Main Traveler)" : `Passenger ${i + 1}`;
      
      if (!p.name.trim()) {
        toast.error(`Name is required for ${pName}`);
        return;
      }
      if (!p.passportNumber.trim() && !p.idCardNumber.trim()) {
        toast.error(`Please provide either a Passport Number or ID Card Number for ${pName}`);
        return;
      }
      if (!p.birthDate) {
        toast.error(`Birth Date is required for ${pName}`);
        return;
      }
      if (!p.age) {
        toast.error(`Age is required for ${pName}`);
        return;
      }
    }

    // Save main user's profile details if they edited them during checkout
    const mainUser = passengerDetails[0];
    if (mainUser) {
      fetch("/api/users/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: mainUser.name,
          title: mainUser.title,
          passportNumber: mainUser.passportNumber,
          idCardNumber: mainUser.idCardNumber,
          birthDate: mainUser.birthDate,
          age: mainUser.age ? parseInt(mainUser.age) : null,
        }),
      }).catch(err => console.warn("Background profile sync notice:", err));
    }

    // 1. Create a pending booking record in the database
    setIsBooking(true);
    const toastId = toast.loading("Preparing your booking record...");
    try {
      const createRes = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gigId: gig.id,
          bookingDate,
          bookingTime,
          groupSize,
          participants: passengerDetails,
          cryptoToken: "USDC",
          selectedPackage: currentPackage,
          selectedAddOns: selectedAddOnIds,
          discountUSD: discountAmount,
          promoCode: activePromo ? activePromo.title : null,
          totalPriceUSD: totalPrice,
        }),
      });

      toast.dismiss(toastId);
      if (!createRes.ok) {
        const errorData = await createRes.json();
        throw new Error(errorData.message || "Failed to initialize booking record.");
      }

      const dbBooking = await createRes.json();
      setCurrentBookingId(dbBooking.id);
      setShowPassengerModal(false);
      setShowWalletModal(true);
    } catch (err: any) {
      toast.dismiss(toastId);
      console.error("Booking initialization error:", err);
      toast.error(err.message || "Could not start booking process.");
    } finally {
      setIsBooking(false);
    }
  };

  const handleBookNow = async (walletType?: SupportedWalletType) => {
    let bookingId: string | null = null;
    try {
      setShowWalletModal(false);
      setIsBooking(true);

      // 1. Create a pending booking in the database first
      const createRes = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gigId: gig.id,
          bookingDate,
          bookingTime,
          groupSize,
          participants: passengerDetails,
          cryptoToken: "USDC",
        }),
      });

      if (!createRes.ok) {
        const errorData = await createRes.json();
        throw new Error(errorData.message || "Failed to create booking in database");
      }

      const dbBooking = await createRes.json();
      bookingId = dbBooking.id;

      toast.info(`Requesting Approval via ${(walletType || "wallet").toUpperCase()}...`);

      const hash = await initiatePayment({
        bookingId: dbBooking.id,
        amountUSD: gig.priceUSD * groupSize,
        token: "USDC", 
        network: "avalanche", 
        guideWalletAddress: gig.guide?.walletAddress || "0x079D9c349741C27565ee04e31E4174F640F512aE", 
        walletType
      });

      // 2. Update booking status to CONFIRMED (funded)
      await fetch(`/api/bookings/${bookingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "CONFIRMED",
          txHash: hash,
          paymentNetwork: "Avalanche C-Chain",
        }),
      });

      setTxHash(hash);
      setShowSuccessModal(true);
      toast.success("Payment Successful! Escrow locked.");
      
    } catch (error: any) {
      console.error(error);
      if (bookingId) {
        try {
          await fetch(`/api/bookings/${bookingId}`, {
            method: "DELETE",
          });
        } catch (delErr) {
          console.error("Failed to delete cancelled booking:", delErr);
        }
      }
      toast.error(error.message || "Transaction failed");
    } finally {
      setIsBooking(false);
    }
  };

  // Deprecated: Midtrans is not used on this platform (full crypto only).
  // This handler is kept as a no-op to avoid breaking references, but is never called.
  const handlePayMidtrans = async () => {
    toast.error("Midtrans payment is not available. Please use crypto wallet payment.");
  };

  // Deprecated: AlchemyPay sandbox was removed. This was generating mock txHash which caused
  // bookings to be confirmed in DB without any real on-chain escrow funding.
  // Kept as no-op to avoid reference errors.
  const handleAlchemyPaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    toast.error("AlchemyPay is not available. Please use crypto wallet payment.");
  };

  const handleAskGuide = async () => {
    if (!session) {
      toast.error("Please sign in to chat with the guide");
      router.push(`/auth/login?callbackUrl=${encodeURIComponent(window.location.pathname)}`);
      return;
    }

    try {
      const user = session.user as any;
      if (user.id === gig.guide.id) {
        toast.error("You cannot chat with yourself");
        return;
      }

      toast.info("Opening chat with guide...");
      const res = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          touristId: user.id,
          guideId: gig.guide.id,
          gigId: gig.id,
        }),
      });

      if (res.ok) {
        router.push(`/dashboard/tourist/messages`);
      } else {
        toast.error("Failed to start chat session");
      }
    } catch (err) {
      console.error(err);
      toast.error("An error occurred");
    }
  };

  if (!gig) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-dark-50">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  // Packages List
  const packagesList = Array.isArray(gig.packages) && gig.packages.length > 0 
    ? gig.packages 
    : [
        {
          id: "default-pkg",
          name: "Standard Guided Tour",
          priceUSD: gig.client_price || gig.priceUSD,
          description: "Full standard guided tour hosted by local guide",
          includes: gig.included?.length > 0 ? gig.included : ["Licensed Local Tour Guide"],
        },
      ];

  const currentPackage = packagesList[selectedPackageIndex] || packagesList[0];
  const basePerPersonPrice = currentPackage?.priceUSD || (gig.client_price || gig.priceUSD);

  // Check active promo for selected bookingDate
  const activePromo = (() => {
    if (!gig.promos || !Array.isArray(gig.promos) || gig.promos.length === 0 || !bookingDate) {
      return null;
    }
    const [y, m, d] = bookingDate.split("-").map(Number);
    const dateObj = new Date(y, m - 1, d);
    const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const currentDayName = dayNames[dateObj.getDay()];

    const match = gig.promos.find(
      (p: any) => p.isActive && (p.daysOfWeek?.includes(currentDayName) || p.daysOfWeek?.length === 0)
    );
    return match || null;
  })();

  const discountPercent = activePromo ? activePromo.discountPercent : 0;
  const gigAddOns: any[] = Array.isArray(gig?.addOns) ? gig.addOns : [];
  const selectedAddOnsList = gigAddOns.filter((a) => selectedAddOnIds.includes(String(a.id)));
  const addOnsTotal = Math.round(
    selectedAddOnsList.reduce((sum, a) => {
      const unit = parseFloat(String(a.client_price ?? a.priceUSD ?? "0"));
      return sum + (a.perPerson ? unit * groupSize : unit);
    }, 0) * 100
  ) / 100;

  const subtotalPrice = Math.round(basePerPersonPrice * groupSize * 100) / 100;
  const discountAmount = Math.round((subtotalPrice * (discountPercent / 100)) * 100) / 100;
  const totalPrice = Math.max(1, Math.round((subtotalPrice + addOnsTotal - discountAmount) * 100) / 100);

  return (
    <div className="min-h-screen bg-dark-50 relative overflow-x-hidden">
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

      <Navbar />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-sm text-dark-500 mb-6">
          <Link href="/" className="hover:text-primary">Home</Link>
          <span>/</span>
          <Link href="/explore" className="hover:text-primary">Explore</Link>
          <span>/</span>
          <span className="text-dark-900">{gig.title}</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-8">
            {/* Image Gallery */}
            <div className="space-y-3">
              <div className="relative rounded-2xl overflow-hidden h-[400px] group shadow-md border border-dark-150">
                <img
                  src={gig.images[currentImage] || "/assets/placeholder.jpg"}
                  alt={gig.title}
                  className="w-full h-full object-cover transition-all duration-500"
                />
                <div className="absolute top-4 left-4 z-10">
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold shadow-sm" style={getBadgeStyle()}>
                    <CategoryIcon category={gig.category} className="w-3.5 h-3.5" /> {gig.category}
                  </span>
                </div>
                <div className="absolute top-4 right-4 z-10">
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold shadow-sm" style={getBadgeStyle()}>
                    ${gig.priceUSD.toFixed(1)} USD
                  </span>
                </div>
                {gig.images.length > 1 && (
                  <>
                    <button
                      onClick={() => setCurrentImage((prev) => (prev === 0 ? gig.images.length - 1 : prev - 1))}
                      className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-dark-800 flex items-center justify-center shadow-lg transition-all opacity-0 group-hover:opacity-100 cursor-pointer"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      onClick={() => setCurrentImage((prev) => (prev === gig.images.length - 1 ? 0 : prev + 1))}
                      className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-dark-800 flex items-center justify-center shadow-lg transition-all opacity-0 group-hover:opacity-100 cursor-pointer"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </>
                )}
              </div>
              
              {gig.images.length > 1 && (
                <div className="flex gap-2 overflow-x-auto py-1 no-scrollbar scroll-smooth">
                  {gig.images.map((img: string, i: number) => (
                    <button
                      key={i}
                      onClick={() => setCurrentImage(i)}
                      className={cn(
                        "w-20 h-14 rounded-xl overflow-hidden flex-shrink-0 border-2 transition-all cursor-pointer relative",
                        currentImage === i ? "border-primary scale-95 shadow-md" : "border-transparent opacity-60 hover:opacity-90"
                      )}
                    >
                      <img src={img} alt={`Preview ${i+1}`} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Title & Meta */}
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold shadow-sm" style={getBadgeStyle()}>
                  <CategoryIcon category={gig.category} className="w-3.5 h-3.5" /> {gig.category}
                </span>
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold shadow-sm" style={getBadgeStyle()}>
                  ${totalPrice.toFixed(1)} USD
                </span>
              </div>
              <h1 className="text-3xl md:text-4xl font-bold text-dark-900 mb-4">{gig.title}</h1>
              <div className="flex flex-wrap items-center gap-4 text-dark-500">
                <div className="flex items-center gap-1">
                  <MapPin className="w-4 h-4" />
                  <span>{gig.location} {getCountryFlag(gig.country)}</span>
                </div>
                <div className="flex items-center gap-1">
                  <Clock className="w-4 h-4" />
                  <span>{gig.durationHours} hours</span>
                </div>
                <div className="flex items-center gap-1">
                  <Users className="w-4 h-4" />
                  <span>Max {gig.maxGroupSize} people</span>
                </div>
                {gig.avgRating > 0 && (
                  <div className="flex items-center gap-1">
                    <Star className="w-4 h-4 fill-accent text-accent" />
                    <span className="font-medium text-dark-900">{gig.avgRating.toFixed(1)}</span>
                    <span>({gig.reviewCount} reviews)</span>
                  </div>
                )}
              </div>
            </div>

            {/* Guide Info */}
            <div className="card p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="relative w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center text-xl text-primary font-bold shrink-0">
                    {gig.guide.avatar ? (
                      <img src={gig.guide.avatar} alt="" className="w-14 h-14 rounded-full object-cover" />
                    ) : (
                      gig.guide.name[0]
                    )}
                    <span className="absolute -bottom-1 -right-1 w-5 h-5 bg-emerald-500 text-white rounded-full flex items-center justify-center text-xs font-bold border-2 border-white shadow-xs" title="Verified Local Guide">✓</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display font-bold text-dark-900 text-base sm:text-lg truncate">
                        {gig.guide.name}
                      </span>
                      <span className="bg-emerald-500/10 text-emerald-700 border border-emerald-500/20 text-[11px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1 shrink-0">
                        <ShieldCheck className="w-3 h-3 text-emerald-600" />
                        Verified Guide
                      </span>
                      {gig.guide.localLicenseStatus === "APPROVED" && (
                        <span className="bg-amber-500/15 text-amber-800 border border-amber-500/30 text-[11px] font-bold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 shrink-0">
                          <Award className="w-3 h-3 text-amber-600" />
                          {gig.guide.localLicenseLabel || "Licensed Local Guide"}
                        </span>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm text-dark-500 mt-0.5">
                      Verified Local Guide · Background Checked · {gig.guide.country} {getCountryFlag(gig.guide.country)}
                    </p>
                  </div>
                </div>

                <Link
                  href={`/guides/${gig.guide.username || gig.guide.id}`}
                  className="btn-outline text-xs sm:text-sm px-4 py-2 text-center rounded-xl font-bold shrink-0 hover:bg-primary hover:text-white transition-all self-start sm:self-auto"
                >
                  View Profile
                </Link>
              </div>
              {gig.guide.bio && (
                <p className="mt-3.5 pt-3.5 border-t border-dark-100 text-dark-600 text-xs sm:text-sm leading-relaxed">{gig.guide.bio}</p>
              )}
            </div>

            {/* Tour Packages Selector */}
            {packagesList.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold text-dark-900 flex items-center gap-2">
                    <Layers className="w-5 h-5 text-primary" /> Select Tour Package
                  </h2>
                  <span className="text-xs font-semibold text-dark-500">
                    {packagesList.length} Option{packagesList.length > 1 ? "s" : ""} Available
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {packagesList.map((pkg: any, idx: number) => {
                    const isSelected = selectedPackageIndex === idx;
                    return (
                      <div
                        key={pkg.id || idx}
                        onClick={() => setSelectedPackageIndex(idx)}
                        className={`p-5 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between relative ${
                          isSelected
                            ? "border-primary bg-primary/[0.02] shadow-sm ring-2 ring-primary/20"
                            : "border-dark-200/90 bg-white hover:border-primary/40 hover:shadow-xs"
                        }`}
                      >
                        {/* Top Header */}
                        <div>
                          <div className="flex items-start justify-between gap-3 mb-2">
                            <div>
                              <h3 className="font-bold text-dark-900 text-base">
                                {pkg.name}
                              </h3>
                              {isSelected && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-primary bg-primary/10 px-2 py-0.5 rounded-full mt-1">
                                  ✓ Selected Tier
                                </span>
                              )}
                            </div>
                            <div className="text-right shrink-0">
                              <span className="text-lg font-black text-primary">
                                ${Number(pkg.priceUSD || 0).toFixed(1)}
                              </span>
                              <span className="block text-[10px] text-dark-400 font-medium">
                                / person
                              </span>
                            </div>
                          </div>

                          {pkg.description && (
                            <p className="text-xs text-dark-600 leading-relaxed mb-4">
                              {pkg.description}
                            </p>
                          )}

                          {/* Inclusions Vertical List */}
                          {pkg.includes && Array.isArray(pkg.includes) && pkg.includes.length > 0 && (
                            <div className="pt-3 border-t border-dark-100 space-y-2">
                              <p className="text-[10px] uppercase font-bold text-emerald-700 tracking-wider flex items-center gap-1.5">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> What&apos;s Included:
                              </p>
                              <ul className="space-y-1.5">
                                {pkg.includes.map((perk: string, pIdx: number) => (
                                  <li key={pIdx} className="flex items-start gap-2 text-xs text-dark-800 font-medium leading-tight">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                                    <span>{perk}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {/* Exclusions Vertical List */}
                          {pkg.excludes && Array.isArray(pkg.excludes) && pkg.excludes.length > 0 && (
                            <div className="pt-3 mt-2 border-t border-dark-100/70 space-y-2">
                              <p className="text-[10px] uppercase font-bold text-red-600/80 tracking-wider flex items-center gap-1.5">
                                <XCircle className="w-3.5 h-3.5 text-red-500" /> Not Included:
                              </p>
                              <ul className="space-y-1.5">
                                {pkg.excludes.map((exItem: string, eIdx: number) => (
                                  <li key={eIdx} className="flex items-start gap-2 text-xs text-dark-400 leading-tight">
                                    <XCircle className="w-3.5 h-3.5 text-red-400/80 shrink-0 mt-0.5" />
                                    <span>{exItem}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>

                        {/* Bottom Select Action Bar */}
                        <div className="pt-4 mt-3">
                          <button
                            type="button"
                            className={`w-full py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                              isSelected
                                ? "bg-primary text-white shadow-xs"
                                : "bg-dark-100/80 text-dark-700 hover:bg-primary/10 hover:text-primary"
                            }`}
                          >
                            {isSelected ? "✓ Active Selection" : "Select This Tier"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Description */}
            <div>
              <h2 className="text-xl font-bold text-dark-900 mb-4">About This Tour</h2>
              <p className="text-dark-600 leading-relaxed whitespace-pre-line">{gig.description}</p>
            </div>

            {/* Languages (Bulat & Modern Pill Style) */}
            {gig.languages?.length > 0 && (
              <div>
                <h2 className="text-xl font-bold text-dark-900 mb-3 flex items-center gap-2">
                  <Globe className="w-5 h-5 text-primary" /> Spoken Languages
                </h2>
                <div className="flex flex-wrap gap-2.5">
                  {gig.languages.map((lang: string) => (
                    <span 
                      key={lang} 
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-primary/10 text-primary border border-primary/25 shadow-xs transition-all hover:scale-105"
                    >
                      <Globe className="w-3.5 h-3.5 opacity-70" />
                      {lang}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Custom Benefits */}
            {gig.benefits?.length > 0 && (
              <div className="border-t border-dark-100 pt-6">
                <h3 className="font-bold text-dark-900 mb-3 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-secondary inline-block" /> Tour Perks & Benefits
                </h3>
                <div className="flex flex-wrap gap-2">
                  {gig.benefits.map((benefit: string) => (
                    <span key={benefit} className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-bold shadow-sm" style={getBadgeStyle()}>
                      {benefit}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Meeting Point with Interactive Map */}
            {gig.meetingPoint && (() => {
              const mapQuery =
                gig.meetingPointLat && gig.meetingPointLng
                  ? `${gig.meetingPointLat},${gig.meetingPointLng}`
                  : `${gig.meetingPoint}${gig.location ? `, ${gig.location}` : ""}`;
              const gmapsOpenUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`;
              const gmapsEmbedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&t=&z=15&ie=UTF8&iwloc=A&output=embed`;

              return (
                <div>
                  <h2 className="text-xl font-bold text-dark-900 mb-3 flex items-center gap-2">
                    <MapPin className="w-5 h-5 text-primary" /> Meeting Point
                  </h2>
                  <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
                    <div className="p-4 bg-gradient-to-r from-slate-50 to-sky-50/70 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center flex-shrink-0">
                          <MapPin className="w-5 h-5 text-blue-600" />
                        </div>
                        <div>
                          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                            Designated Meetup Spot
                          </p>
                          <p className="text-sm font-bold text-slate-900 mt-0.5">{gig.meetingPoint}</p>
                        </div>
                      </div>
                      <a
                        href={gmapsOpenUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Open in Google Maps
                      </a>
                    </div>
                    <div className="w-full h-56 sm:h-64 bg-slate-100">
                      <iframe
                        title="Meeting Point Map"
                        src={gmapsEmbedUrl}
                        className="w-full h-full border-0"
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                      />
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Reviews */}
            <div>
              <h2 className="text-xl font-bold text-dark-900 mb-6">
                Reviews {gig.reviewCount > 0 && `(${gig.reviewCount})`}
              </h2>
              {gig.reviews?.length > 0 ? (
                <div className="space-y-4">
                  {gig.reviews.map((review: any) => (
                    <ReviewCard key={review.id} review={review} />
                  ))}
                </div>
              ) : (
                <p className="text-dark-500">No reviews yet. Be the first to review!</p>
              )}
            </div>
          </div>

          {/* Booking Sidebar */}
          <div className="lg:col-span-1">
            <div className="sticky top-24 card p-6 space-y-5">
              {/* Selected Package Header */}
              <div className="p-3.5 bg-dark-50 rounded-2xl border border-dark-100 space-y-1">
                <div className="flex items-center justify-between text-xs text-dark-500 font-semibold">
                  <span className="flex items-center gap-1"><Layers className="w-3.5 h-3.5 text-primary" /> Selected Tier:</span>
                  <span className="text-primary font-bold truncate max-w-[140px]">{currentPackage?.name}</span>
                </div>
                <div className="flex items-baseline justify-between pt-1">
                  <span className="text-2xl font-black text-dark-900">${Number(basePerPersonPrice || 0).toFixed(1)}</span>
                  <span className="text-xs text-dark-400">/ person</span>
                </div>
              </div>

              <div className="flex items-center gap-2 text-sm">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold shadow-sm" style={getBadgeStyle()}>
                  ${Number(basePerPersonPrice || 0).toFixed(1)} USD
                </span>
                <span className="text-dark-400 text-xs">per person</span>
              </div>

              {/* Active Promo Notice Banner */}
              {activePromo && (
                <div className="p-3 rounded-xl bg-gradient-to-r from-amber-500/10 via-amber-500/15 to-amber-500/10 border border-amber-500/30 flex items-center gap-2.5 text-amber-900 shadow-xs">
                  <Percent className="w-4 h-4 text-amber-600 shrink-0" />
                  <div className="text-xs">
                    <p className="font-bold text-amber-800">{activePromo.title}</p>
                    <p className="text-[11px] text-amber-700 font-medium">
                      {activePromo.discountPercent}% discount active for selected date!
                    </p>
                  </div>
                </div>
              )}

              {/* INTERACTIVE GUIDE CALENDAR PICKER (UNAVAILABLE DAYS TOTALLY DISABLED) */}
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-bold text-dark-800 mb-1">Select Tour Date *</label>
                  <GuideCalendarPicker
                    selectedDate={bookingDate}
                    onSelectDate={(dateStr) => setBookingDate(dateStr)}
                    availableDays={gig.availableDays}
                    bookedRanges={gig.bookedRanges || []}
                    durationDays={gig.durationDays || 1}
                  />
                </div>

                {(timeMenuOpen || groupMenuOpen) && (
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => {
                      setTimeMenuOpen(false);
                      setGroupMenuOpen(false);
                    }}
                  />
                )}

                <div className="relative">
                  <label className="block text-sm font-bold text-dark-800 mb-1.5">Departure Time</label>
                  {(() => {
                    const validSlots = getAvailableTimeSlots(bookingDate);
                    if (bookingDate && validSlots.length === 0) {
                      return (
                        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800">
                          All departure times for today have passed. Please select another date.
                        </div>
                      );
                    }
                    const getPeriodLabel = (slot: string) => {
                      const mins = parseTimeSlotMinutes(slot);
                      if (mins === null) return "Tour Slot";
                      if (mins < 12 * 60) return "Morning";
                      if (mins < 17 * 60) return "Afternoon";
                      return "Evening";
                    };
                    return (
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => {
                            setGroupMenuOpen(false);
                            setTimeMenuOpen((prev) => !prev);
                          }}
                          className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border bg-white text-left transition-all cursor-pointer ${
                            timeMenuOpen
                              ? "border-blue-500 ring-2 ring-blue-500/15 shadow-sm"
                              : "border-slate-200 hover:border-blue-300"
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                              <Clock className="w-4 h-4" />
                            </span>
                            <div>
                              <p className="text-sm font-bold text-slate-900 leading-tight">{bookingTime}</p>
                              <p className="text-[11px] text-slate-500 font-medium">{getPeriodLabel(bookingTime)} Departure</p>
                            </div>
                          </div>
                          <ChevronDown
                            className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                              timeMenuOpen ? "rotate-180 text-blue-600" : ""
                            }`}
                          />
                        </button>

                        {timeMenuOpen && (
                          <div className="absolute left-0 right-0 mt-1.5 z-30 rounded-2xl bg-white border border-slate-200 shadow-xl shadow-slate-900/10 p-1.5 space-y-1 max-h-60 overflow-y-auto">
                            {validSlots.map((t: string) => {
                              const selected = t === bookingTime;
                              return (
                                <button
                                  key={t}
                                  type="button"
                                  onClick={() => {
                                    setBookingTime(t);
                                    setTimeMenuOpen(false);
                                  }}
                                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                                    selected
                                      ? "bg-blue-50 border border-blue-200 text-blue-700"
                                      : "hover:bg-slate-50 border border-transparent text-slate-700"
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5">
                                    <Clock className={`w-3.5 h-3.5 ${selected ? "text-blue-600" : "text-slate-400"}`} />
                                    <span className="text-sm font-bold">{t}</span>
                                    <span
                                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                        selected
                                          ? "bg-blue-100 text-blue-700"
                                          : "bg-slate-100 text-slate-500"
                                      }`}
                                    >
                                      {getPeriodLabel(t)}
                                    </span>
                                  </div>
                                  {selected && <Check className="w-4 h-4 text-blue-600 shrink-0" />}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>

                <div className="relative">
                  <label className="block text-sm font-bold text-dark-800 mb-1.5">Group Size</label>
                  <button
                    type="button"
                    onClick={() => {
                      setTimeMenuOpen(false);
                      setGroupMenuOpen((prev) => !prev);
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border bg-white text-left transition-all cursor-pointer ${
                      groupMenuOpen
                        ? "border-blue-500 ring-2 ring-blue-500/15 shadow-sm"
                        : "border-slate-200 hover:border-blue-300"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-8 h-8 rounded-lg bg-sky-50 border border-sky-100 text-sky-600 flex items-center justify-center shrink-0">
                        <Users className="w-4 h-4" />
                      </span>
                      <div>
                        <p className="text-sm font-bold text-slate-900 leading-tight">
                          {groupSize} {groupSize === 1 ? "person" : "people"}
                        </p>
                        <p className="text-[11px] text-slate-500 font-medium">
                          Max {gig.maxGroupSize} guests
                        </p>
                      </div>
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                        groupMenuOpen ? "rotate-180 text-blue-600" : ""
                      }`}
                    />
                  </button>

                  {groupMenuOpen && (
                    <div className="absolute left-0 right-0 mt-1.5 z-30 rounded-2xl bg-white border border-slate-200 shadow-xl shadow-slate-900/10 p-1.5 space-y-1 max-h-56 overflow-y-auto">
                      {Array.from({ length: gig.maxGroupSize }).map((_, i) => {
                        const count = i + 1;
                        const selected = count === groupSize;
                        return (
                          <button
                            key={count}
                            type="button"
                            onClick={() => {
                              setGroupSize(count);
                              setGroupMenuOpen(false);
                            }}
                            className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                              selected
                                ? "bg-blue-50 border border-blue-200 text-blue-700"
                                : "hover:bg-slate-50 border border-transparent text-slate-700"
                            }`}
                          >
                            <span className="text-sm font-bold">
                              {count} {count === 1 ? "person" : "people"}
                            </span>
                            {selected && <Check className="w-4 h-4 text-blue-600 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
                {/* Optional Checkout Add-Ons */}
                {gigAddOns.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-bold text-dark-800">
                        Enhance Your Tour (Optional)
                      </label>
                      {selectedAddOnIds.length === 0 && (
                        <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">
                          Recommended
                        </span>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      {gigAddOns.map((addon) => {
                        const checked = selectedAddOnIds.includes(String(addon.id));
                        const unitPrice = parseFloat(String(addon.client_price ?? addon.priceUSD ?? "0"));
                        const displayPrice = addon.perPerson ? unitPrice * groupSize : unitPrice;
                        return (
                          <button
                            key={addon.id}
                            type="button"
                            onClick={() =>
                              setSelectedAddOnIds((prev) =>
                                prev.includes(String(addon.id))
                                  ? prev.filter((id) => id !== String(addon.id))
                                  : [...prev, String(addon.id)]
                              )
                            }
                            className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-all cursor-pointer ${
                              checked
                                ? "bg-blue-50 border-blue-400 text-blue-900 shadow-xs"
                                : "bg-white border-slate-200 hover:border-blue-300 text-slate-700"
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${
                                  checked
                                    ? "bg-blue-600 border-blue-600 text-white"
                                    : "border-slate-300 bg-white"
                                }`}
                              >
                                {checked && <Check className="w-3 h-3" />}
                              </span>
                              <div className="min-w-0">
                                <p className="text-xs font-bold truncate">{addon.name}</p>
                                <p className="text-[10px] opacity-75">
                                  {addon.perPerson ? `$${unitPrice.toFixed(2)} / person` : "Flat per group"}
                                </p>
                              </div>
                            </div>
                            <span className="text-xs font-extrabold shrink-0">
                              +${displayPrice.toFixed(2)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Pricing Breakdown */}
              <div className="border-t border-dark-100 pt-4 space-y-2">
                <div className="flex justify-between text-xs text-dark-500">
                  <span>${basePerPersonPrice} × {groupSize} person{groupSize > 1 ? "s" : ""}</span>
                  <span className="text-dark-900 font-semibold">${subtotalPrice.toFixed(2)}</span>
                </div>

                {addOnsTotal > 0 && (
                  <div className="flex justify-between text-xs text-blue-700 font-semibold">
                    <span>Add-Ons ({selectedAddOnIds.length} selected)</span>
                    <span>+${addOnsTotal.toFixed(2)}</span>
                  </div>
                )}

                {discountAmount > 0 && (
                  <div className="flex justify-between text-xs text-amber-600 font-bold">
                    <span className="flex items-center gap-1">
                      <Tag className="w-3 h-3" /> {activePromo?.title || "Promo Discount"} ({discountPercent}%)
                    </span>
                    <span>-${discountAmount.toFixed(2)}</span>
                  </div>
                )}

                <div className="flex justify-between font-bold text-dark-900 pt-2 border-t border-dark-100 text-base">
                  <span>Total Due</span>
                  <span className="text-lg text-primary">${totalPrice.toFixed(2)} USD</span>
                </div>
              </div>

               <div className="space-y-3">
                {!gig?.guide?.walletAddress && (
                  <div className="bg-red-500/10 border border-red-500/25 p-3 rounded-xl flex items-start gap-2 mb-3">
                    <AlertCircle className="w-4.5 h-4.5 text-red-600 flex-shrink-0 mt-0.5" />
                    <p className="text-xs text-red-750 font-bold leading-relaxed">
                      Booking is temporarily disabled because this guide has not connected their payout wallet to receive payments.
                    </p>
                  </div>
                )}
                
                {(() => {
                  const isAnyGuide = Boolean(
                    session?.user && (
                      (session.user as any).role === "GUIDE" ||
                      (session.user as any).guideStatus === "APPROVED"
                    )
                  );

                  const isOwnGig = Boolean(
                    session?.user && (
                      (session.user as any).id === gig.guideId ||
                      (session.user as any).id === gig.guide?.id ||
                      session.user.email === gig.guide?.email
                    )
                  );

                  const isDayOff = bookingDate ? (() => {
                    const [y, m, d] = bookingDate.split("-").map(Number);
                    const dayName = new Date(y, m - 1, d).toLocaleDateString("en-US", { weekday: "long" });
                    return gig.availableDays && gig.availableDays.length > 0 && !gig.availableDays.includes(dayName);
                  })() : false;

                  const isNoTimesToday = Boolean(bookingDate && getAvailableTimeSlots(bookingDate).length === 0);

                  const isBtnDisabled = isBooking || loading || !gig?.guide?.walletAddress || isDayOff || isAnyGuide || isNoTimesToday;

                  return (
                    <div className="space-y-3">
                      {isAnyGuide && (
                        <div className="bg-amber-500/10 border border-amber-500/25 p-3 rounded-xl flex items-start gap-2 mb-1">
                          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                          <p className="text-xs text-amber-800 dark:text-amber-300 font-bold leading-relaxed">
                            {isOwnGig 
                              ? "You are the guide for this tour. Self-booking is disabled." 
                              : "Tour Guide accounts are in View-Only mode. Booking is reserved for Tourists."}
                          </p>
                        </div>
                      )}

                      <button 
                        onClick={handleOpenPassengerModal}
                        disabled={isBtnDisabled}
                        className={`btn-primary w-full py-4 text-lg font-bold shadow-lg ${isBtnDisabled ? 'opacity-50 cursor-not-allowed shadow-none bg-dark-400 border-dark-400' : 'shadow-primary/20 cursor-pointer'}`}
                      >
                        {isBooking 
                          ? "Processing Payment..." 
                          : isOwnGig 
                            ? "Own Tour (Self-Booking Off)" 
                            : isAnyGuide
                              ? "Tourist Only (Guide Mode Active)"
                              : isDayOff 
                                ? "Guide is OFF on Selected Date" 
                                : "Book & Pay"}
                      </button>
                    </div>
                  );
                })()}

                {txHash && (
                  <div className="text-xs text-secondary break-all bg-secondary/10 p-2 rounded">
                    Tx Hash: {txHash}
                  </div>
                )}
              </div>

              <button
                onClick={handleAskGuide}
                className="btn-outline w-full flex items-center justify-center gap-2 py-3 cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" />
                Ask Guide
              </button>

              <div className="flex items-center gap-2 text-xs text-dark-400 pt-2">
                <Shield className="w-4 h-4" />
                <span>Protected escrow · Free cancellation 48h before</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Passenger Details Completion Modal */}
      {showPassengerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-dark-900/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl p-6 md:p-8 max-w-2xl w-full shadow-2xl relative my-8 animate-in fade-in zoom-in duration-200 max-h-[90vh] flex flex-col">
            <button 
              onClick={() => setShowPassengerModal(false)}
              className="absolute top-4 right-4 text-dark-400 hover:text-dark-900 p-1 bg-dark-50 hover:bg-dark-100 rounded-full transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="pb-4 border-b border-dark-100">
              <h2 className="text-xl font-bold text-dark-900">Passenger Information</h2>
              <p className="text-xs text-dark-500 mt-1">Please provide required details for all participants. At least one document number (Passport or ID Card) is required per traveler.</p>
            </div>

            <form onSubmit={handlePassengerFormSubmit} className="flex-1 overflow-y-auto py-6 space-y-6 pr-2">
              {passengerDetails.map((passenger, index) => (
                <div key={index} className="bg-dark-50 border border-dark-100 rounded-2xl p-5 space-y-4">
                  <div className="flex flex-col md:flex-row justify-between md:items-center gap-2 pb-2 border-b border-dark-200">
                    <h3 className="font-bold text-sm text-dark-800 flex items-center gap-2">
                      <UserIcon className="w-4 h-4 text-primary" />
                      {index === 0 ? "Traveler 1 (You / Main Account)" : `Traveler ${index + 1}`}
                    </h3>

                    {index > 0 && savedCompanions.length > 0 && (
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold text-dark-500 uppercase">Load Saved:</span>
                        <select
                          value={passenger.selectedCompanionId || ""}
                          onChange={(e) => handleSelectCompanion(index, e.target.value)}
                          className="text-[11px] font-semibold bg-white border border-dark-200 rounded px-2 py-1 max-w-[160px] focus:border-primary outline-none"
                        >
                          <option value="">-- Add New Member --</option>
                          {savedCompanions.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.title ? `${c.title}. ` : ""}{c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-dark-600 uppercase tracking-wider mb-1">Salutation</label>
                      <select
                        value={passenger.title}
                        onChange={(e) => {
                          const updated = [...passengerDetails];
                          updated[index].title = e.target.value;
                          setPassengerDetails(updated);
                        }}
                        className="input text-xs py-2 px-2"
                        required
                      >
                        <option value="Mr">Mr.</option>
                        <option value="Mrs">Mrs.</option>
                        <option value="Ms">Ms.</option>
                      </select>
                    </div>
                    <div className="col-span-2">
                      <label className="block text-[10px] font-bold text-dark-600 uppercase tracking-wider mb-1">Full Name</label>
                      <input
                        type="text"
                        value={passenger.name}
                        onChange={(e) => {
                          const updated = [...passengerDetails];
                          updated[index].name = e.target.value;
                          setPassengerDetails(updated);
                        }}
                        placeholder="Name (as in Passport/ID)"
                        className="input text-xs py-2"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-dark-600 uppercase tracking-wider mb-1">Passport Number</label>
                      <input
                        type="text"
                        value={passenger.passportNumber}
                        onChange={(e) => {
                          const updated = [...passengerDetails];
                          updated[index].passportNumber = e.target.value.toUpperCase();
                          setPassengerDetails(updated);
                        }}
                        placeholder="Passport Number (E.g. A1234567)"
                        className="input text-xs py-2"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-dark-600 uppercase tracking-wider mb-1">ID Card Number (NIK)</label>
                      <input
                        type="text"
                        value={passenger.idCardNumber}
                        onChange={(e) => {
                          const updated = [...passengerDetails];
                          updated[index].idCardNumber = e.target.value.replace(/\D/g, "");
                          setPassengerDetails(updated);
                        }}
                        placeholder="ID NIK (16 Digits)"
                        className="input text-xs py-2"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-dark-600 uppercase tracking-wider mb-1">Date of Birth</label>
                      <input
                        type="date"
                        value={passenger.birthDate}
                        onChange={(e) => {
                          const updated = [...passengerDetails];
                          updated[index].birthDate = e.target.value;
                          setPassengerDetails(updated);
                        }}
                        className="input text-xs py-2"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-dark-600 uppercase tracking-wider mb-1">Age</label>
                      <input
                        type="number"
                        value={passenger.age}
                        onChange={(e) => {
                          const updated = [...passengerDetails];
                          updated[index].age = e.target.value;
                          setPassengerDetails(updated);
                        }}
                        placeholder="Age"
                        className="input text-xs py-2"
                        required
                      />
                    </div>
                  </div>
                </div>
              ))}

              <div className="pt-2">
                <button
                  type="submit"
                  className="btn-primary w-full py-3.5 text-sm font-bold flex items-center justify-center gap-1.5 shadow-lg shadow-primary/10"
                >
                  Confirm Details & Proceed to Pay
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Success Modal */}
      {showSuccessModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-dark-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl p-8 max-w-md w-full shadow-2xl relative animate-in fade-in zoom-in duration-300">
            <div className="w-16 h-16 bg-secondary/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-8 h-8 text-secondary" />
            </div>
            
            <h2 className="text-2xl font-bold text-center text-dark-900 mb-2">Payment Successful!</h2>
            <p className="text-center text-dark-500 mb-6">Your payment is safely held in protected escrow until your tour completes.</p>
            
            <div className="bg-dark-50 rounded-xl p-5 mb-6 space-y-3">
              <div className="flex items-center gap-2 text-dark-900 font-semibold mb-2">
                <Receipt className="w-5 h-5" /> Receipt
              </div>
              <div className="flex justify-between text-sm text-dark-600">
                <span>Tour</span>
                <span className="font-medium text-right max-w-[150px] truncate">{gig.title}</span>
              </div>
              <div className="flex justify-between text-sm text-dark-600">
                <span>Date & Time</span>
                <span className="font-medium">{bookingDate} @ {bookingTime}</span>
              </div>
              <div className="flex justify-between text-sm text-dark-600">
                <span>Group Size</span>
                <span className="font-medium">{groupSize} {groupSize === 1 ? "person" : "people"}</span>
              </div>
              <div className="border-t border-dark-200 my-2 pt-2 flex justify-between text-sm font-bold text-dark-900">
                <span>Total Paid</span>
                <span className="text-secondary">${totalPrice.toFixed(2)} USD</span>
              </div>
              <div className="text-[10px] text-dark-400 font-mono break-all mt-2 pt-2 border-t border-dark-100">
                Ref: {txHash}
              </div>
            </div>
            
            <button 
              onClick={() => router.push('/dashboard/tourist/bookings')}
              className="btn-primary w-full flex items-center justify-center gap-2"
            >
              Go to My Bookings <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Web3 Multi-Wallet Escrow Checkout Modal */}
      <PaymentModal
        isOpen={showWalletModal}
        onClose={() => {
          // Never delete the booking if payment already succeeded (txHash is set)
          if (currentBookingId && !txHash) {
            fetch(`/api/bookings/${currentBookingId}`, { method: "DELETE" }).catch(() => {});
            setCurrentBookingId(null);
          }
          setShowWalletModal(false);
        }}
        amount={totalPrice}
        token="USDC"
        gigTitle={gig?.title || "Tour Experience"}
        bookingDate={bookingDate}
        bookingId={currentBookingId || (gig ? `BK_${gig.id.slice(-6)}` : undefined)}
        guideAddress={gig?.payoutAddress || gig?.guide?.walletAddress || undefined}
        onConfirm={async (hash, network) => {
          const confirmedBookingId = currentBookingId;
          setTxHash(hash);
          setCurrentBookingId(null);
          const toastId = toast.loading("Confirming booking and generating receipt...");
          try {
            if (confirmedBookingId) {
              const patchRes = await fetch(`/api/bookings/${confirmedBookingId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  status: "CONFIRMED",
                  txHash: hash,
                  paymentNetwork: network === "sepolia" ? "Ethereum Sepolia Testnet" : "Avalanche C-Chain",
                }),
              });
              if (!patchRes.ok) {
                const patchErr = await patchRes.json();
                console.warn("Booking confirmation warning:", patchErr);
              }
            }
            toast.dismiss(toastId);
            toast.success("Booking confirmed! PDF receipt has been sent to your email.");
            setShowSuccessModal(true);
          } catch (err) {
            toast.dismiss(toastId);
            console.error("Booking confirmation error:", err);
            setShowSuccessModal(true);
          }
        }}
      />

      {/* Alchemy Pay Sandbox Modal */}
      {showAlchemyPayModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-dark-900/70 backdrop-blur-md p-4">
          <div className="bg-white rounded-3xl w-full max-w-sm shadow-2xl overflow-hidden relative animate-in slide-in-from-bottom-10 duration-300">
            <div className="bg-primary p-6 text-white text-center relative">
              <button onClick={() => { setShowAlchemyPayModal(false); setShowAlchemypayIframe(false); }} className="absolute top-4 right-4 text-white/70 hover:text-white">&times;</button>
              <h2 className="text-2xl font-black tracking-tight mb-1">Alchemy Pay</h2>
              <p className="text-white/80 text-sm">Instant Payment Checkout</p>
            </div>
            
            <div className="p-6 text-center space-y-4 py-8">
              <div className="w-16 h-16 bg-yellow-500/10 text-yellow-600 rounded-full flex items-center justify-center mx-auto animate-pulse">
                <AlertCircle className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold text-dark-900">Alchemy Pay Under Maintenance</h3>
              <p className="text-sm text-dark-600 max-w-xs mx-auto leading-relaxed">
                Alchemy Pay is currently undergoing scheduled platform upgrades. We will be back online on <strong className="text-dark-900 font-bold">July 20, 2026</strong>.
              </p>
              <button 
                onClick={() => { setShowAlchemyPayModal(false); setShowWalletModal(true); }}
                className="w-full bg-dark-900 hover:bg-dark-950 text-white font-bold py-3 rounded-xl transition-colors text-sm cursor-pointer"
              >
                Choose Another Method
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
