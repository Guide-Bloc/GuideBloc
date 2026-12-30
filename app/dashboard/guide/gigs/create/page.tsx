"use client";

import { useState, useEffect, Suspense } from "react";
import { useSession } from "next-auth/react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import toast from "react-hot-toast";
import {
  Rocket, Info, Image as ImageIcon, MapPin, Camera, DollarSign, Clock, Users, X,
  FileText, Globe, Loader2, AlertCircle, Calendar, CheckCircle, XCircle,
  Languages as LanguagesIcon, Sparkles, Plus, Layers, Percent, Tag, Trash2,
  CheckCircle2, ArrowRight, ArrowLeft, Eye, Compass, ShieldCheck, Upload,
  Wallet, Copy, Check
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { CONFIG } from "@/lib/config";
import PaymentModal from "@/components/payment/PaymentModal";
import { COUNTRIES as countries } from "@/lib/countries";
import { uploadImageFile } from "@/lib/uploadImage";
import InteractivePinMap from "@/components/map/InteractivePinMap";
import GuideAvailabilityCalendar from "@/components/booking/GuideAvailabilityCalendar";
import {
  PRESET_CATEGORIES,
  MAX_CATEGORY_LENGTH,
  dedupeCategories,
  resolveCanonicalCategory,
} from "@/lib/category";

interface TourPackageItem {
  id: string;
  name: string;
  priceUSD: number | string;
  description: string;
  includes: string[];
  excludes: string[];
}

interface TourPromoItem {
  id: string;
  title: string;
  discountPercent: number;
  daysOfWeek: string[];
  isActive: boolean;
}

const PRESET_LANGUAGES = [
  "English",
  "Indonesian",
  "Japanese",
  "Mandarin",
  "Spanish",
  "French",
  "German",
  "Korean",
  "Arabic",
  "Italian",
  "Russian",
  "Thai",
  "Vietnamese",
];

const ALL_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const MORNING_TIMES = ["06:00 AM", "07:00 AM", "08:00 AM", "09:00 AM", "10:00 AM", "11:00 AM"];
const AFTERNOON_TIMES = ["12:00 PM", "01:00 PM", "02:00 PM", "03:00 PM", "04:00 PM", "05:00 PM"];
const NIGHT_TIMES = ["06:00 PM", "07:00 PM", "08:00 PM", "09:00 PM", "10:00 PM", "11:00 PM", "12:00 AM"];
const ALL_TIMES = [...MORNING_TIMES, ...AFTERNOON_TIMES, ...NIGHT_TIMES];

const WIZARD_STEPS = [
  { step: 1, title: "Overview", subtitle: "Title & Location", icon: Compass },
  { step: 2, title: "Logistics", subtitle: "Timing & Schedule", icon: Calendar },
  { step: 3, title: "Packages", subtitle: "Pricing & Tiers", icon: Layers },
  { step: 4, title: "Media", subtitle: "Photos Upload", icon: ImageIcon },
  { step: 5, title: "Review", subtitle: "Preview & Publish", icon: Eye },
];

function CreateGigContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editGigId = searchParams.get("edit");
  const { data: session } = useSession();
  const user = session?.user as any;
  const [smartAccountAddress, setSmartAccountAddress] = useState<string>("");
  const [payoutMode, setPayoutMode] = useState<"smart" | "custom">("smart");
  const [customPayoutAddress, setCustomPayoutAddress] = useState<string>("");
  const [copiedWallet, setCopiedWallet] = useState(false);

  useEffect(() => {
    if (!session) return;
    fetch("/api/wallet/smart-account")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.smartAccountAddress) {
          setSmartAccountAddress(data.smartAccountAddress);
        }
      })
      .catch(() => {});
  }, [session]);

  const defaultSmartWallet = smartAccountAddress || user?.walletAddress || "";
  const isCustomAddressValid = /^0x[a-fA-F0-9]{40}$/.test(customPayoutAddress.trim());
  const payoutWallet =
    payoutMode === "custom" ? customPayoutAddress.trim() : defaultSmartWallet;
  const hasWallet =
    payoutMode === "custom" ? isCustomAddressValid : !!defaultSmartWallet;

  // Wizard Navigation State
  const [currentStep, setCurrentStep] = useState(1);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);

  const [isCreating, setIsCreating] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const clearFieldError = (key: string) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };
  const [boostAlgorithm, setBoostAlgorithm] = useState(false);
  const [pendingBoostGigId, setPendingBoostGigId] = useState<string | null>(null);
  const [activatingBoost, setActivatingBoost] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    title: "",
    price: "",
    durationHours: "4",
    durationDays: "1",
    tourFormat: "GROUP",
    maxGroupSize: "8",
    location: "",
    meetingPoint: "",
    meetingPointLat: "",
    meetingPointLng: "",
    meetingPointPhoto: "",
    category: "Adventure",
    country: "Indonesia",
    description: "",
  });

  const [availableDays, setAvailableDays] = useState<string[]>(ALL_DAYS);
  const [availableTimes, setAvailableTimes] = useState<string[]>(["08:00 AM", "01:00 PM", "06:00 PM"]);
  const [blockedDates, setBlockedDates] = useState<string[]>([]);
  const [customTimeInput, setCustomTimeInput] = useState("");
  const [addOns, setAddOns] = useState<
    { id: string; name: string; category: string; priceUSD: string; perPerson: boolean }[]
  >([]);
  const [loadingEdit, setLoadingEdit] = useState(false);

  const [availableCategories, setAvailableCategories] = useState<string[]>(PRESET_CATEGORIES);
  const [showCustomCategory, setShowCustomCategory] = useState(false);
  const [customCategoryInput, setCustomCategoryInput] = useState("");

  useEffect(() => {
    fetch("/api/gigs?limit=1")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.availableCategories) && data.availableCategories.length > 0) {
          setAvailableCategories((prev) => dedupeCategories([...prev, ...data.availableCategories]));
        }
      })
      .catch(() => {});
  }, []);

  const handleAddCustomCategory = () => {
    const { category, matchedExisting, wasMerged } = resolveCanonicalCategory(
      customCategoryInput,
      availableCategories
    );
    if (!category || category.length < 2) {
      toast.error("Category must be at least 2 characters.");
      return;
    }

    if (matchedExisting) {
      setFormData((prev) => ({ ...prev, category }));
      toast.success(
        wasMerged
          ? `Merged with existing category "${category}" (duplicates prevented)`
          : `Category "${category}" already exists — selected!`
      );
    } else {
      setAvailableCategories((prev) => dedupeCategories([...prev, category]));
      setFormData((prev) => ({ ...prev, category }));
      toast.success(`Custom category "${category}" added!`);
    }
    setCustomCategoryInput("");
    setShowCustomCategory(false);
  };

  // Load existing gig data when editing (?edit=<id>)
  useEffect(() => {
    if (!editGigId) return;
    setLoadingEdit(true);
    fetch(`/api/gigs/${editGigId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((gig) => {
        if (!gig) {
          toast.error("Gig not found");
          return;
        }
        document.title = `Edit ${gig.title} | GuideBloc.`;
        setFormData({
          title: gig.title || "",
          price: String(gig.guide_price || gig.priceUSD || ""),
          durationHours: String(gig.durationHours || 4),
          durationDays: String(gig.durationDays || 1),
          tourFormat: gig.tourFormat === "PRIVATE" ? "PRIVATE" : "GROUP",
          maxGroupSize: String(gig.maxGroupSize || 8),
          location: gig.location || "",
          meetingPoint: gig.meetingPoint || "",
          meetingPointLat: gig.lat !== null && gig.lat !== undefined ? String(gig.lat) : "",
          meetingPointLng: gig.lng !== null && gig.lng !== undefined ? String(gig.lng) : "",
          meetingPointPhoto: gig.meetingPointPhoto || "",
          category: gig.category || "Adventure",
          country: gig.country || "Indonesia",
          description: gig.description || "",
        });
        if (Array.isArray(gig.availableDays) && gig.availableDays.length > 0) {
          setAvailableDays(gig.availableDays);
        }
        if (Array.isArray(gig.availableTimes) && gig.availableTimes.length > 0) {
          setAvailableTimes(gig.availableTimes);
        }
        if (Array.isArray(gig.blockedDates)) {
          setBlockedDates(gig.blockedDates);
        }
        if (Array.isArray(gig.addOns) && gig.addOns.length > 0) {
          setAddOns(
            gig.addOns.map((a: any, idx: number) => ({
              id: a.id || `addon_${idx}`,
              name: a.name || "",
              category: a.category || "EXTRA",
              priceUSD: String(a.guide_price ?? a.priceUSD ?? ""),
              perPerson: Boolean(a.perPerson),
            }))
          );
        }
        if (Array.isArray(gig.languages) && gig.languages.length > 0) {
          setSelectedLanguages(gig.languages);
        }
        if (Array.isArray(gig.images) && gig.images.length > 0) {
          setImages(gig.images);
        }
        if (Array.isArray(gig.packages) && gig.packages.length > 0) {
          setPackages(
            gig.packages.map((p: any, idx: number) => ({
              id: p.id || `pkg-${idx + 1}`,
              name: p.name || `Tier ${idx + 1}`,
              priceUSD: p.guide_price ?? p.priceUSD ?? "",
              description: p.description || "",
              includes: Array.isArray(p.includes) ? p.includes : [],
              excludes: Array.isArray(p.excludes) ? p.excludes : [],
            }))
          );
        } else {
          setPackages([
            {
              id: "pkg-1",
              name: "Standard",
              priceUSD: gig.guide_price || gig.priceUSD || "",
              description: "Complete guided tour experience",
              includes: Array.isArray(gig.included) ? gig.included : [],
              excludes: Array.isArray(gig.excluded) ? gig.excluded : [],
            },
          ]);
        }
        if (Array.isArray(gig.promos)) {
          setPromos(gig.promos);
        }
        if (gig.payoutAddress) {
          setPayoutMode("custom");
          setCustomPayoutAddress(gig.payoutAddress);
        }
      })
      .catch(() => toast.error("Failed to load gig details"))
      .finally(() => setLoadingEdit(false));
  }, [editGigId]);

  // Packages State
  const [packages, setPackages] = useState<TourPackageItem[]>([
    {
      id: "pkg-1",
      name: "",
      priceUSD: "",
      description: "",
      includes: [],
      excludes: [],
    },
  ]);
  const [packagePerkInput, setPackagePerkInput] = useState<Record<number, string>>({});
  const [packageExcludeInput, setPackageExcludeInput] = useState<Record<number, string>>({});

  // Promos State
  const [promos, setPromos] = useState<TourPromoItem[]>([]);

  // Languages State
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>(["English", "Indonesian"]);
  const [customLangInput, setCustomLangInput] = useState("");

  // Images State
  const [images, setImages] = useState<string[]>([]);

  // Step Validation Logic
  const validateStep = (stepNumber: number): boolean => {
    const errors: Record<string, string> = {};

    switch (stepNumber) {
      case 1:
        if (!formData.title.trim()) {
          errors.title = "Tour title is required";
        }
        if (!formData.location.trim()) {
          errors.location = "Specific location or city is required";
        }
        break;

      case 2: {
        const dur = parseInt(formData.durationHours);
        if (isNaN(dur) || dur < 1) {
          errors.durationHours = "Duration must be at least 1 hour";
        }
        const grp = parseInt(formData.maxGroupSize);
        if (isNaN(grp) || grp < 1) {
          errors.maxGroupSize = "Max group size must be at least 1 person";
        }
        if (availableDays.length === 0) {
          errors.availableDays = "Select at least 1 available tour day";
        }
        if (availableTimes.length === 0) {
          errors.availableTimes = "Select at least 1 departure time slot";
        }
        if (selectedLanguages.length === 0) {
          errors.languages = "Select at least 1 spoken language";
        }
        const descLen = formData.description.trim().length;
        if (descLen < 20) {
          errors.description = `Minimum 20 characters required (${descLen}/20)`;
        }
        break;
      }

      case 3:
        if (packages.length === 0) {
          errors.packages = "Configure at least 1 tour package";
        }
        for (let i = 0; i < packages.length; i++) {
          const pkg = packages[i];
          if (!pkg.name.trim()) {
            errors[`pkg_name_${i}`] = `Package #${i + 1} name is required`;
          }
          const price = parseFloat(String(pkg.priceUSD || 0));
          if (isNaN(price) || price < 0.01) {
            errors[`pkg_price_${i}`] = `Min $0.01 USD required`;
          }
        }
        break;

      case 4:
        if (images.length === 0) {
          errors.images = "Please upload at least 1 photo for your tour";
        }
        break;

      case 5:
      default:
        break;
    }

    setFieldErrors(errors);
    const firstError = Object.values(errors)[0];
    if (firstError) {
      toast.error(firstError);
      return false;
    }
    return true;
  };

  const handleNextStep = () => {
    if (validateStep(currentStep)) {
      if (!completedSteps.includes(currentStep)) {
        setCompletedSteps(prev => [...prev, currentStep]);
      }
      if (currentStep < 5) {
        setCurrentStep(prev => prev + 1);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }
  };

  const handlePrevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(prev => prev - 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleJumpToStep = (targetStep: number) => {
    // Allow jumping to any step that has been completed or is the current step or immediate next step if valid
    if (targetStep < currentStep || completedSteps.includes(targetStep - 1)) {
      setCurrentStep(targetStep);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  // Package Management Handlers
  const addPackage = () => {
    if (packages.length >= 4) {
      toast.error("Maximum 4 packages allowed per tour");
      return;
    }
    const newId = `pkg-${Date.now()}`;
    setPackages([
      ...packages,
      {
        id: newId,
        name: "",
        priceUSD: "",
        description: "",
        includes: [],
        excludes: [],
      },
    ]);
    toast.success(`Package ${packages.length + 1} added!`);
  };

  const removePackage = (index: number) => {
    if (packages.length <= 1) {
      toast.error("You must have at least 1 package");
      return;
    }
    setPackages(packages.filter((_, i) => i !== index));
  };

  const updatePackageField = (index: number, field: keyof TourPackageItem, value: any) => {
    setPackages(prev => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  const addPackageInclude = (pkgIndex: number, customItem?: string) => {
    const perk = (customItem || packagePerkInput[pkgIndex] || "").trim();
    if (!perk) return;
    setPackages(prev => {
      const copy = [...prev];
      if (!copy[pkgIndex].includes) copy[pkgIndex].includes = [];
      if (!copy[pkgIndex].includes.includes(perk)) {
        copy[pkgIndex].includes = [...copy[pkgIndex].includes, perk];
      }
      return copy;
    });
    if (!customItem) {
      setPackagePerkInput(prev => ({ ...prev, [pkgIndex]: "" }));
    }
  };

  const removePackageInclude = (pkgIndex: number, includeIndex: number) => {
    setPackages(prev => {
      const copy = [...prev];
      copy[pkgIndex].includes = copy[pkgIndex].includes.filter((_, i) => i !== includeIndex);
      return copy;
    });
  };

  const addPackageExclude = (pkgIndex: number, customItem?: string) => {
    const item = (customItem || packageExcludeInput[pkgIndex] || "").trim();
    if (!item) return;
    setPackages(prev => {
      const copy = [...prev];
      if (!copy[pkgIndex].excludes) copy[pkgIndex].excludes = [];
      if (!copy[pkgIndex].excludes.includes(item)) {
        copy[pkgIndex].excludes = [...copy[pkgIndex].excludes, item];
      }
      return copy;
    });
    if (!customItem) {
      setPackageExcludeInput(prev => ({ ...prev, [pkgIndex]: "" }));
    }
  };

  const removePackageExclude = (pkgIndex: number, excludeIndex: number) => {
    setPackages(prev => {
      const copy = [...prev];
      if (copy[pkgIndex].excludes) {
        copy[pkgIndex].excludes = copy[pkgIndex].excludes.filter((_, i) => i !== excludeIndex);
      }
      return copy;
    });
  };

  // Promo Handlers
  const addPromo = () => {
    if (promos.length >= 3) {
      toast.error("Maximum 3 active promo rules allowed");
      return;
    }
    setPromos([
      ...promos,
      {
        id: `promo-${Date.now()}`,
        title: "Special Day Discount",
        discountPercent: 15,
        daysOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday"],
        isActive: true,
      },
    ]);
    toast.success("Promo rule added!");
  };

  const removePromo = (index: number) => {
    setPromos(promos.filter((_, i) => i !== index));
  };

  const updatePromoField = (index: number, field: keyof TourPromoItem, value: any) => {
    setPromos(prev => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  const togglePromoDay = (promoIndex: number, day: string) => {
    setPromos(prev => {
      const copy = [...prev];
      const days = copy[promoIndex].daysOfWeek;
      if (days.includes(day)) {
        if (days.length > 1) {
          copy[promoIndex].daysOfWeek = days.filter(d => d !== day);
        }
      } else {
        copy[promoIndex].daysOfWeek = [...days, day];
      }
      return copy;
    });
  };

  // Spoken Languages Handlers
  const toggleLanguage = (lang: string) => {
    if (selectedLanguages.includes(lang)) {
      if (selectedLanguages.length > 1) {
        setSelectedLanguages(selectedLanguages.filter(l => l !== lang));
      } else {
        toast.error("Please keep at least 1 spoken language");
      }
    } else {
      setSelectedLanguages([...selectedLanguages, lang]);
    }
  };

  const addCustomLanguage = () => {
    if (!customLangInput.trim()) return;
    const lang = customLangInput.trim();
    if (!selectedLanguages.includes(lang)) {
      setSelectedLanguages([...selectedLanguages, lang]);
      setCustomLangInput("");
      toast.success(`Added language: ${lang}`);
    } else {
      toast.error("Language is already selected");
    }
  };

  // Departure Time Handlers
  const handleAddCustomTime = () => {
    if (!customTimeInput) return;
    let [h, m] = customTimeInput.split(":").map(Number);
    const modifier = h >= 12 ? "PM" : "AM";
    if (h > 12) h -= 12;
    if (h === 0) h = 12;
    const formatted = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")} ${modifier}`;

    if (!availableTimes.includes(formatted)) {
      setAvailableTimes([...availableTimes, formatted]);
      setCustomTimeInput("");
      toast.success(`Added custom departure time: ${formatted}`);
    } else {
      toast.error("This time slot is already added");
    }
  };

  // Image Handlers
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    clearFieldError("images");
    if (e.target.files) {
      const filesArray = Array.from(e.target.files);
      
      if (images.length + filesArray.length > 5) {
        toast.error("You can upload a maximum of 5 images");
        return;
      }

      filesArray.forEach(async (file) => {
        if (!file.type.startsWith("image/")) {
          toast.error(`${file.name} is not an image file`);
          return;
        }
        
        if (file.size > 10 * 1024 * 1024) {
          toast.error(`${file.name} exceeds the 10MB size limit`);
          return;
        }

        const tid = toast.loading(`Uploading ${file.name}...`);
        try {
          const url = await uploadImageFile(file, "gigs", { maxWidth: 1400, quality: 0.8 });
          setImages((prev) => [...prev, url]);
          toast.success(`${file.name} uploaded!`, { id: tid });
        } catch (err: any) {
          console.error("R2 image upload error:", err);
          toast.error(err?.message || `Failed to upload ${file.name}`, { id: tid });
        }
      });
    }
  };

  const compressImage = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        const canvas = document.createElement("canvas");
        const MAX_WIDTH = 1200;
        const MAX_HEIGHT = 1200;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height = Math.round((height * MAX_WIDTH) / width);
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width = Math.round((width * MAX_HEIGHT) / height);
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", 0.75));
        } else {
          reject(new Error("Canvas context failed"));
        }
      };
      img.onerror = (err) => reject(err);
      img.src = url;
    });
  };

  const handleMeetingPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Image exceeds the 10MB size limit.");
      return;
    }
    const tid = toast.loading("Uploading meeting point photo...");
    try {
      const url = await uploadImageFile(file, "meeting-points", { maxWidth: 1200, quality: 0.8 });
      setFormData((prev) => ({ ...prev, meetingPointPhoto: url }));
      toast.success("Meeting point photo uploaded!", { id: tid });
    } catch (err: any) {
      toast.error(err?.message || "Failed to upload meeting point photo", { id: tid });
    }
    e.target.value = "";
  };

  const removeImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  // Final Publish Handler
  const handleCreate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    
    // Validate all steps before submission
    for (let s = 1; s <= 4; s++) {
      if (!validateStep(s)) {
        setCurrentStep(s);
        return;
      }
    }

    if (payoutMode === "custom" && !isCustomAddressValid) {
      toast.error("Please enter a valid 0x... EVM payout wallet address.");
      return;
    }

    try {
      setIsCreating(true);
      toast.loading(editGigId ? "Saving tour gig changes..." : "Publishing your tour gig...", { id: "create-gig" });

      const baseGuidePrice = parseFloat(String(packages[0].priceUSD)) || 0.01;
      const aggregatedIncluded = Array.from(new Set(packages.flatMap(p => p.includes || [])));
      const aggregatedExcluded = Array.from(new Set(packages.flatMap(p => p.excludes || [])));

      const endpoint = editGigId ? `/api/gigs/${editGigId}` : "/api/gigs";
      const method = editGigId ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: formData.title,
          description: formData.description,
          category: formData.category,
          location: formData.location,
          country: formData.country,
          meetingPoint: formData.meetingPoint,
          lat: formData.meetingPointLat ? parseFloat(formData.meetingPointLat) : null,
          lng: formData.meetingPointLng ? parseFloat(formData.meetingPointLng) : null,
          meetingPointPhoto: formData.meetingPointPhoto || null,
          languages: selectedLanguages,
          included: aggregatedIncluded,
          excluded: aggregatedExcluded,
          durationHours: parseInt(formData.durationHours),
          durationDays: Math.max(1, parseInt(formData.durationDays) || 1),
          tourFormat: formData.tourFormat === "PRIVATE" ? "PRIVATE" : "GROUP",
          maxGroupSize: parseInt(formData.maxGroupSize),
          guide_price: baseGuidePrice,
          images: images,
          benefits: aggregatedIncluded,
          availableDays,
          availableTimes,
          blockedDates,
          addOns: addOns
            .filter((a) => a.name.trim() && parseFloat(a.priceUSD) > 0)
            .map((a) => ({
              id: a.id,
              name: a.name.trim(),
              category: a.category,
              guide_price: parseFloat(a.priceUSD),
              perPerson: a.perPerson,
            })),
          packages: packages.map((pkg) => {
            const parsedP = parseFloat(String(pkg.priceUSD));
            const guide_p = !isNaN(parsedP) && parsedP > 0 ? parsedP : baseGuidePrice;
            const client_p = Math.round(guide_p * 1.10 * 100) / 100;
            const fee_p = Math.round((client_p - guide_p) * 100) / 100;
            return {
              ...pkg,
              guide_price: guide_p,
              client_price: client_p,
              platform_fee: fee_p,
              priceUSD: client_p,
            };
          }),
          promos: promos.filter(p => p.isActive && p.discountPercent > 0),
          payoutAddress: payoutMode === "custom" ? customPayoutAddress.trim() : null,
        }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.message || (editGigId ? "Failed to update gig" : "Failed to create gig"));
      }

      const newGig = await res.json();
      toast.success(editGigId ? "Tour gig updated successfully!" : "Tour gig published successfully!", { id: "create-gig" });

      if (boostAlgorithm) {
        setPendingBoostGigId(newGig.id);
        return;
      }

      router.push("/dashboard/guide/gigs");
      
    } catch (error: any) {
      console.error("Create gig error:", error);
      toast.error(error.message || "Failed to create gig", { id: "create-gig" });
    } finally {
      setIsCreating(false);
    }
  };

  const handleBoostConfirmed = async (txHash: string, network: string) => {
    if (!pendingBoostGigId) return;
    setActivatingBoost(true);
    try {
      const res = await fetch("/api/monetization/boost", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gigId: pendingBoostGigId, txHash, network }),
      });
      if (res.ok) {
        toast.success("Gig published and boosted to Featured for 7 days!");
      } else {
        const err = await res.json();
        toast.error(err.message || "Boost registration failed. You can activate it from My Gigs.");
      }
    } catch {
      toast.error("Network error activating boost.");
    } finally {
      setActivatingBoost(false);
      setPendingBoostGigId(null);
      router.push("/dashboard/guide/gigs");
    }
  };

  const handleBoostSkipped = () => {
    setPendingBoostGigId(null);
    toast.success("Gig published! You can boost it anytime from My Gigs.");
    router.push("/dashboard/guide/gigs");
  };

  return (
    <DashboardLayout role="guide">
      <div className="max-w-4xl mx-auto space-y-8 pb-20">
        
        {/* Top Header (Editorial, Containerless) */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-primary">
              <Sparkles className="w-3.5 h-3.5" />
              Guide Creator Studio
            </span>

            <button
              type="button"
              onClick={() => router.push("/dashboard/guide/gigs")}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-dark-600 hover:text-dark-900 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to My Gigs</span>
            </button>
          </div>

          <h1 className="text-3xl sm:text-4xl font-black text-dark-900 tracking-tight font-display">
            {editGigId ? "Edit Tour Gig" : "Create New Tour Gig"}
          </h1>
          <p className="text-sm sm:text-base text-dark-600 max-w-2xl leading-relaxed">
            Follow the guided steps below to craft a professional, high-converting tour listing.
          </p>
        </div>

        {/* Payout Destination Selector (Smart Account Gasless vs Custom Wallet/Exchange) */}
        <div className="bg-white border border-dark-200 p-4 sm:p-5 rounded-2xl shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-700 flex items-center justify-center flex-shrink-0">
                <Wallet className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-bold text-dark-900 text-sm">
                  Payout Destination (90% Guide Net Share)
                </h4>
                <p className="text-[11px] text-dark-500">
                  Choose where tour earnings from this gig will be settled after completion.
                </p>
              </div>
            </div>

            <div className="inline-flex p-1 rounded-xl bg-dark-100 self-start sm:self-center">
              <button
                type="button"
                onClick={() => setPayoutMode("smart")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  payoutMode === "smart"
                    ? "bg-white text-emerald-700 shadow-xs"
                    : "text-dark-600 hover:text-dark-900"
                }`}
              >
                GuideBloc Wallet (Zero Fee)
              </button>
              <button
                type="button"
                onClick={() => setPayoutMode("custom")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  payoutMode === "custom"
                    ? "bg-white text-primary shadow-xs"
                    : "text-dark-600 hover:text-dark-900"
                }`}
              >
                Custom Wallet / Exchange
              </button>
            </div>
          </div>

          {payoutMode === "smart" ? (
            defaultSmartWallet ? (
              <div className="bg-emerald-50/70 border border-emerald-200 p-3.5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <code className="text-xs font-mono font-bold text-dark-900 bg-white px-2.5 py-1 rounded-lg border border-emerald-200 break-all">
                    {defaultSmartWallet}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(defaultSmartWallet);
                      setCopiedWallet(true);
                      toast.success("Wallet address copied!");
                      setTimeout(() => setCopiedWallet(false), 2000);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-emerald-100 border border-emerald-200 text-[11px] font-semibold text-emerald-800 transition cursor-pointer"
                  >
                    {copiedWallet ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copiedWallet ? "Copied" : "Copy"}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => router.push("/dashboard/guide/wallet")}
                  className="text-xs font-bold text-emerald-800 hover:underline self-start sm:self-center whitespace-nowrap cursor-pointer"
                >
                  Manage / Withdraw →
                </button>
              </div>
            ) : (
              <div className="bg-amber-500/10 border border-amber-500/30 p-3.5 rounded-xl flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <div className="text-xs text-amber-900">
                  GuideBloc Wallet not activated yet.{" "}
                  <button
                    type="button"
                    onClick={() => router.push("/dashboard/guide/wallet")}
                    className="font-bold text-primary hover:underline cursor-pointer"
                  >
                    Go to Wallet Setup →
                  </button>
                </div>
              </div>
            )
          ) : (
            <div className="space-y-2 bg-dark-50 p-3.5 rounded-xl border border-dark-200">
              <label className="block text-xs font-bold text-dark-700">
                Custom Payout or Exchange Deposit Address (0x...)
              </label>
              <input
                type="text"
                value={customPayoutAddress}
                onChange={(e) => setCustomPayoutAddress(e.target.value)}
                placeholder="0x... (Personal payout or Exchange deposit address)"
                className={`w-full px-3 py-2.5 bg-white border rounded-xl text-xs font-mono outline-none transition ${
                  customPayoutAddress.trim() && !isCustomAddressValid
                    ? "border-red-500 focus:border-red-500"
                    : "border-dark-200 focus:border-primary"
                }`}
              />
              {customPayoutAddress.trim() && !isCustomAddressValid && (
                <p className="text-[11px] text-red-600 font-semibold">
                  Invalid address. Must start with 0x and be 42 characters long.
                </p>
              )}
              <p className="text-[11px] text-dark-500 leading-relaxed">
                <strong>Important:</strong> Make sure this 0x address supports USD (USDC/USDT) deposits on the active network before saving.
              </p>
            </div>
          )}
        </div>

        {/* WIZARD STEPPER HEADER */}
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-dark-100 shadow-sm space-y-4">
          <div className="grid grid-cols-5 gap-2 sm:gap-4">
            {WIZARD_STEPS.map((s) => {
              const Icon = s.icon;
              const isCurrent = currentStep === s.step;
              const isDone = completedSteps.includes(s.step) || s.step < currentStep;
              const canJump = isDone || s.step === currentStep;

              return (
                <button
                  key={s.step}
                  type="button"
                  onClick={() => canJump && handleJumpToStep(s.step)}
                  disabled={!canJump}
                  className={`text-left p-2.5 sm:p-3.5 rounded-2xl transition-all relative flex flex-col justify-between ${
                    isCurrent
                      ? "bg-primary text-white shadow-md shadow-primary/20 scale-[1.02]"
                      : isDone
                      ? "bg-emerald-50 text-emerald-800 border border-emerald-200/80 hover:bg-emerald-100/60 cursor-pointer"
                      : "bg-dark-50/70 text-dark-400 opacity-60 cursor-not-allowed"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black ${
                      isCurrent
                        ? "bg-white text-primary"
                        : isDone
                        ? "bg-emerald-600 text-white"
                        : "bg-dark-200 text-dark-600"
                    }`}>
                      {isDone && !isCurrent ? <CheckCircle2 className="w-3.5 h-3.5" /> : s.step}
                    </span>
                    <Icon className={`w-4 h-4 hidden sm:block ${
                      isCurrent ? "text-white" : isDone ? "text-emerald-600" : "text-dark-400"
                    }`} />
                  </div>

                  <div>
                    <h4 className={`text-xs font-bold tracking-tight truncate ${
                      isCurrent ? "text-white" : isDone ? "text-emerald-950" : "text-dark-700"
                    }`}>
                      {s.title}
                    </h4>
                    <p className={`text-[10px] hidden md:block truncate mt-0.5 ${
                      isCurrent ? "text-white/80" : isDone ? "text-emerald-700" : "text-dark-400"
                    }`}>
                      {s.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Stepper Progress Bar */}
          <div className="w-full bg-dark-100 rounded-full h-1.5 overflow-hidden">
            <div 
              className="bg-primary h-full transition-all duration-500 rounded-full"
              style={{ width: `${(currentStep / 5) * 100}%` }}
            />
          </div>
        </div>

        {/* STEP CONTENT CONTAINER */}
        <div className="space-y-6">

          {/* ================= STEP 1: OVERVIEW & LOCATION ================= */}
          {currentStep === 1 && (
            <div className="card p-6 sm:p-8 space-y-6 animate-in fade-in duration-300">
              <div className="border-b border-dark-100 pb-4">
                <div className="flex items-center gap-2 text-primary font-bold text-xs uppercase tracking-wider mb-1">
                  <Compass className="w-4 h-4" /> Step 1 of 5
                </div>
                <h2 className="text-xl font-black text-dark-900 font-display">
                  Tour Overview & Location
                </h2>
                <p className="text-xs text-dark-500 mt-0.5">
                  Give your tour an enticing title and specify where the experience takes place.
                </p>
              </div>

              <div className="space-y-5">
                <div>
                  <label className="block text-sm font-bold text-dark-800 mb-1.5">
                    Tour Title *
                  </label>
                  <input
                    type="text"
                    className={`w-full p-3.5 rounded-2xl outline-none text-dark-950 font-semibold text-base transition-all border ${
                      fieldErrors.title
                        ? "bg-red-50/50 border-red-500 ring-2 ring-red-500/20"
                        : "bg-dark-50/50 border-dark-200 focus:border-primary focus:ring-2 focus:ring-primary/20"
                    }`}
                    placeholder="e.g. Kyoto Golden Hour: Secret Bamboo Groves & Tea Tasting"
                    value={formData.title}
                    onChange={e => {
                      setFormData({...formData, title: e.target.value});
                      clearFieldError("title");
                    }}
                    autoFocus
                  />
                  {fieldErrors.title ? (
                    <p className="text-xs font-semibold text-red-600 mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" /> {fieldErrors.title}
                    </p>
                  ) : (
                    <p className="text-[11px] text-dark-400 mt-1">
                      Clear, evocative titles attract up to 3x more bookings from international travelers.
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-sm font-bold text-dark-800 flex items-center gap-1.5">
                        <Globe className="w-4 h-4 text-primary" /> Category *
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowCustomCategory((v) => !v)}
                        className="text-xs font-bold text-primary hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {showCustomCategory ? "Cancel" : "Add Custom"}
                      </button>
                    </div>
                    <select
                      className="w-full p-3.5 bg-dark-50/50 border border-dark-200 rounded-2xl focus:border-primary outline-none text-dark-950 font-medium cursor-pointer"
                      value={formData.category}
                      onChange={e => setFormData({...formData, category: e.target.value})}
                    >
                      {availableCategories.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                    {showCustomCategory && (
                      <div className="mt-2 flex gap-2">
                        <input
                          type="text"
                          maxLength={MAX_CATEGORY_LENGTH}
                          value={customCategoryInput}
                          onChange={(e) => setCustomCategoryInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddCustomCategory();
                            }
                          }}
                          placeholder="e.g. Jungle, Surfing, Street Food..."
                          className="flex-1 px-3 py-2 bg-white border border-dark-200 rounded-xl text-xs font-medium text-dark-950 focus:border-primary outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleAddCustomCategory}
                          className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-600 transition-colors cursor-pointer"
                        >
                          Add
                        </button>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-dark-800 mb-1.5 flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-primary" /> Destination Country *
                    </label>
                    <select
                      className="w-full p-3.5 bg-dark-50/50 border border-dark-200 rounded-2xl focus:border-primary outline-none text-dark-950 font-medium cursor-pointer"
                      value={formData.country}
                      onChange={e => setFormData({...formData, country: e.target.value})}
                    >
                      {countries.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-bold text-dark-800 mb-1.5">
                      Specific Location / City *
                    </label>
                    <input
                      type="text"
                      className={`w-full p-3.5 rounded-2xl outline-none text-dark-950 font-medium border transition-all ${
                        fieldErrors.location
                          ? "bg-red-50/50 border-red-500 ring-2 ring-red-500/20"
                          : "bg-dark-50/50 border-dark-200 focus:border-primary"
                      }`}
                      placeholder="e.g. Kyoto, Japan or Ubud, Bali"
                      value={formData.location}
                      onChange={e => {
                        setFormData({...formData, location: e.target.value});
                        clearFieldError("location");
                      }}
                    />
                    {fieldErrors.location && (
                      <p className="text-xs font-semibold text-red-600 mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" /> {fieldErrors.location}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-dark-800 mb-1.5 flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-emerald-600" /> Designated Meeting Point (Landmark / Address)
                    </label>
                    <input
                      type="text"
                      className="w-full p-3.5 bg-dark-50/50 border border-dark-200 rounded-2xl focus:border-primary outline-none text-dark-950 font-medium"
                      placeholder="e.g. In front of Hachiko Statue, Shibuya Exit 8"
                      value={formData.meetingPoint}
                      onChange={e => setFormData({...formData, meetingPoint: e.target.value})}
                    />
                  </div>
                </div>

                {/* Meeting Point Pin & Reference Card */}
                <div className="bg-dark-50/60 border border-dark-200/80 rounded-2xl p-4 sm:p-5 space-y-4">
                  <div>
                    <h3 className="text-sm font-bold text-dark-900 flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-primary" /> Pin Meeting Point on Map
                    </h3>
                    <p className="text-xs text-dark-500 mt-0.5">
                      Search a location or click directly on the map to drop your pin — coordinates are saved automatically.
                    </p>
                  </div>

                  {/* Interactive Click-to-Pin Map */}
                  <InteractivePinMap
                    lat={formData.meetingPointLat}
                    lng={formData.meetingPointLng}
                    defaultQuery={[formData.meetingPoint, formData.location, formData.country].filter(Boolean).join(", ")}
                    onPinSelect={(lat, lng, label) => {
                      setFormData((prev) => ({
                        ...prev,
                        meetingPointLat: lat,
                        meetingPointLng: lng,
                        meetingPoint: prev.meetingPoint || label || "",
                      }));
                    }}
                  />

                  {/* Meeting Point Reference Photo (Local Upload Only) */}
                  <div className="pt-3 border-t border-dark-200/60 space-y-2.5">
                    <label className="block text-xs font-bold text-dark-700 flex items-center gap-1.5">
                      <Camera className="w-3.5 h-3.5 text-primary" /> Meeting Point Reference Photo (Optional)
                    </label>
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-dashed border-primary/50 hover:border-primary hover:bg-primary/5 text-xs font-bold text-primary cursor-pointer transition-all">
                        <Upload className="w-3.5 h-3.5" />
                        Upload from Device
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handleMeetingPhotoUpload}
                        />
                      </label>
                      <p className="text-[11px] text-dark-400">
                        Upload a photo of the meeting gate, signage, or landmark from your device.
                      </p>
                    </div>
                    {formData.meetingPointPhoto && (
                      <div className="relative inline-block mt-1">
                        <div className="w-36 h-24 rounded-xl overflow-hidden border border-dark-200 bg-dark-100 shadow-xs">
                          <img src={formData.meetingPointPhoto} alt="Meeting spot preview" className="w-full h-full object-cover" />
                        </div>
                        <button
                          type="button"
                          onClick={() => setFormData((prev) => ({ ...prev, meetingPointPhoto: "" }))}
                          aria-label="Remove reference photo"
                          className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-dark-900 text-white flex items-center justify-center shadow-md hover:bg-red-600 transition-colors cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================= STEP 2: SCHEDULE & LOGISTICS ================= */}
          {currentStep === 2 && (
            <div className="card p-6 sm:p-8 space-y-6 animate-in fade-in duration-300">
              <div className="border-b border-dark-100 pb-4">
                <div className="flex items-center gap-2 text-primary font-bold text-xs uppercase tracking-wider mb-1">
                  <Calendar className="w-4 h-4" /> Step 2 of 5
                </div>
                <h2 className="text-xl font-black text-dark-900 font-display">
                  Schedule, Logistics & Description
                </h2>
                <p className="text-xs text-dark-500 mt-0.5">
                  Set how long your tour takes, group size capacity, available departure times, and languages.
                </p>
              </div>

              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-bold text-dark-800 mb-1.5 flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-primary" /> Duration (Hours) *
                    </label>
                    <input 
                      type="number" 
                      min="1"
                      className={`w-full p-3.5 rounded-2xl outline-none text-dark-950 font-medium border transition-all ${
                        fieldErrors.durationHours
                          ? "bg-red-50/50 border-red-500 ring-2 ring-red-500/20"
                          : "bg-dark-50/50 border-dark-200 focus:border-primary"
                      }`}
                      placeholder="4"
                      value={formData.durationHours}
                      onChange={e => {
                        setFormData({...formData, durationHours: e.target.value});
                        clearFieldError("durationHours");
                      }}
                    />
                    {fieldErrors.durationHours && (
                      <p className="text-xs font-semibold text-red-600 mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" /> {fieldErrors.durationHours}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-dark-800 mb-1.5 flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-primary" /> Max Group Size (Travelers) *
                    </label>
                    <input 
                      type="number" 
                      min="1"
                      className={`w-full p-3.5 rounded-2xl outline-none text-dark-950 font-medium border transition-all ${
                        fieldErrors.maxGroupSize
                          ? "bg-red-50/50 border-red-500 ring-2 ring-red-500/20"
                          : "bg-dark-50/50 border-dark-200 focus:border-primary"
                      }`}
                      placeholder="8"
                      value={formData.maxGroupSize}
                      onChange={e => {
                        setFormData({...formData, maxGroupSize: e.target.value});
                        clearFieldError("maxGroupSize");
                      }}
                    />
                    {fieldErrors.maxGroupSize && (
                      <p className="text-xs font-semibold text-red-600 mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" /> {fieldErrors.maxGroupSize}
                      </p>
                    )}
                  </div>
                </div>

                {/* Tour Format & Multi-Day Duration */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-bold text-dark-800 mb-1.5">
                      Tour Format
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(["GROUP", "PRIVATE"] as const).map((fmt) => {
                        const active = formData.tourFormat === fmt;
                        return (
                          <button
                            key={fmt}
                            type="button"
                            onClick={() => setFormData({ ...formData, tourFormat: fmt })}
                            className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                              active
                                ? "bg-blue-50 border-blue-500 text-blue-800 shadow-xs"
                                : "bg-white border-dark-200 text-dark-600 hover:border-blue-300"
                            }`}
                          >
                            <p className="text-xs font-extrabold">
                              {fmt === "PRIVATE" ? "Private Tour" : "Group Tour"}
                            </p>
                            <p className="text-[10px] opacity-75 mt-0.5">
                              {fmt === "PRIVATE" ? "Exclusive 1-on-1 or private party" : "Shared with other travelers"}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-dark-800 mb-1.5 flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-primary" /> Trip Length (Single / Multi-Day)
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { days: "1", label: "1 Day" },
                        { days: "2", label: "2D / 1N" },
                        { days: "3", label: "3D / 2N" },
                        { days: "4", label: "4D / 3N" },
                        { days: "5", label: "5D / 4N" },
                      ].map((opt) => {
                        const active = String(formData.durationDays) === opt.days;
                        return (
                          <button
                            key={opt.days}
                            type="button"
                            onClick={() => setFormData({ ...formData, durationDays: opt.days })}
                            className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                              active
                                ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                                : "bg-white border-slate-200 text-slate-700 hover:border-blue-300"
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Guide Block Dates Calendar UI */}
                <div className="space-y-2 pt-2 border-t border-dark-100">
                  <div>
                    <label className="block text-sm font-bold text-dark-800 flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-rose-500" /> Block Unavailable Dates (Optional)
                    </label>
                    <p className="text-xs text-dark-500 mt-0.5">
                      Click specific dates on the calendar to block them yourself. Tourists will not be able to book blocked dates.
                    </p>
                  </div>
                  <GuideAvailabilityCalendar
                    blockedDates={blockedDates}
                    onChange={setBlockedDates}
                  />
                </div>

                {/* Available Days Selector */}
                <div className="space-y-2 pt-2 border-t border-dark-100">
                  <label className="block text-sm font-bold text-dark-800 flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-primary" /> Available Tour Days *
                  </label>
                  <p className="text-xs text-dark-500">Toggle the days of the week you host this tour:</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {ALL_DAYS.map((day) => {
                      const isSelected = availableDays.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => {
                            if (isSelected) {
                              if (availableDays.length > 1) {
                                setAvailableDays(availableDays.filter(d => d !== day));
                              } else {
                                toast.error("Please keep at least 1 tour day");
                              }
                            } else {
                              setAvailableDays([...availableDays, day]);
                            }
                          }}
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                            isSelected
                              ? "bg-primary text-white border-primary shadow-xs"
                              : "bg-dark-50 text-dark-600 border-dark-200 hover:border-dark-350"
                          }`}
                        >
                          {day}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Time Slots Selector */}
                <div className="space-y-2 pt-2 border-t border-dark-100">
                  <div className="flex items-center justify-between">
                    <label className="block text-sm font-bold text-dark-800 flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-primary" /> Departure Time Slots *
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const durHours = parseFloat(formData.durationHours) || 4;
                        const durationMins = durHours * 60;
                        const selected: string[] = [];
                        let lastEnd = -1;
                        for (const time of ALL_TIMES) {
                          const [t, mod] = time.split(" ");
                          let [h, m] = t.split(":").map(Number);
                          if (mod === "PM" && h < 12) h += 12;
                          if (mod === "AM" && h === 12) h = 0;
                          const start = h * 60 + m;
                          if (lastEnd === -1 || start >= lastEnd) {
                            selected.push(time);
                            lastEnd = start + durationMins;
                          }
                        }
                        setAvailableTimes(selected);
                        toast.success("Auto-spaced time slots generated!");
                      }}
                      className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                    >
                      ⚡ Auto-space slots
                    </button>
                  </div>
                  <p className="text-xs text-dark-500">Select start times for tourists to book (click to toggle):</p>

                  <div className="flex flex-wrap gap-2 pt-1 items-center">
                    {availableTimes.map((time) => (
                      <button
                        key={time}
                        type="button"
                        onClick={() => {
                          if (availableTimes.length > 1) {
                            setAvailableTimes(availableTimes.filter(t => t !== time));
                          } else {
                            toast.error("You must keep at least 1 time slot");
                          }
                        }}
                        className="px-3.5 py-2 rounded-xl text-xs font-bold transition-all border bg-primary text-white border-primary shadow-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        {time}
                        <X className="w-3.5 h-3.5 hover:opacity-80" />
                      </button>
                    ))}

                    {ALL_TIMES.filter(t => !availableTimes.includes(t)).map((time) => (
                      <button
                        key={time}
                        type="button"
                        onClick={() => setAvailableTimes([...availableTimes, time])}
                        className="px-3.5 py-2 rounded-xl text-xs font-bold transition-all border bg-dark-50 text-dark-600 border-dark-200 hover:border-dark-350 cursor-pointer"
                      >
                        + {time}
                      </button>
                    ))}

                    <div className="flex items-center gap-1.5 bg-dark-50 border border-dark-200 rounded-xl px-2.5 py-1.5">
                      <input
                        type="time"
                        value={customTimeInput}
                        onChange={(e) => setCustomTimeInput(e.target.value)}
                        className="bg-transparent text-xs font-bold text-dark-800 outline-none w-16"
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomTime}
                        className="px-2.5 py-1 bg-primary text-white text-xs font-bold rounded-lg hover:bg-primary-dark transition-all cursor-pointer"
                      >
                        + Add
                      </button>
                    </div>
                  </div>

                  {/* Overlap Notice */}
                  {(() => {
                    const durHours = parseFloat(formData.durationHours) || 4;
                    const durMins = durHours * 60;
                    const parseMins = (tStr: string) => {
                      const [t, mod] = tStr.split(" ");
                      let [h, m] = t.split(":").map(Number);
                      if (mod === "PM" && h < 12) h += 12;
                      if (mod === "AM" && h === 12) h = 0;
                      return h * 60 + m;
                    };

                    const sorted = [...availableTimes].sort((a, b) => parseMins(a) - parseMins(b));
                    const overlaps: { t1: string; t2: string; end1Str: string }[] = [];

                    for (let i = 0; i < sorted.length; i++) {
                      const s1 = parseMins(sorted[i]);
                      const e1 = s1 + durMins;
                      for (let j = i + 1; j < sorted.length; j++) {
                        const s2 = parseMins(sorted[j]);
                        if (s2 < e1) {
                          const endH = Math.floor(e1 / 60) % 24;
                          const endM = e1 % 60;
                          const mod = endH >= 12 ? "PM" : "AM";
                          const displayH = endH > 12 ? endH - 12 : endH === 0 ? 12 : endH;
                          const end1Str = `${String(displayH).padStart(2, "0")}:${String(endM).padStart(2, "0")} ${mod}`;
                          overlaps.push({ t1: sorted[i], t2: sorted[j], end1Str });
                        }
                      }
                    }

                    if (overlaps.length > 0) {
                      return (
                        <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-900 text-xs space-y-1 mt-2">
                          <div className="font-bold text-amber-700 flex items-center gap-1.5">
                            <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                            <span>Schedule Overlap Notice ({durHours}-Hour Tour)</span>
                          </div>
                          <p className="text-[11px] text-amber-800 leading-relaxed">
                            A <strong>{durHours}-hour tour</strong> starting at <strong>{overlaps[0].t1}</strong> finishes at <strong>{overlaps[0].end1Str}</strong>. The <strong>{overlaps[0].t2}</strong> departure slot overlaps while you are still hosting the previous group.
                          </p>
                        </div>
                      );
                    }
                    return null;
                  })()}
                </div>

                {/* Spoken Languages Selector */}
                <div className="space-y-2 pt-2 border-t border-dark-100">
                  <label className="block text-sm font-bold text-dark-800 flex items-center gap-1.5">
                    <LanguagesIcon className="w-4 h-4 text-primary" /> Spoken Languages *
                  </label>
                  <p className="text-xs text-dark-500">Select which languages you can comfortably guide in:</p>
                  <div className="flex flex-wrap gap-2 pt-1 items-center">
                    {selectedLanguages.map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => toggleLanguage(lang)}
                        className="px-3.5 py-1.5 rounded-full text-xs font-bold transition-all border bg-primary text-white border-primary shadow-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <Globe className="w-3 h-3" />
                        {lang}
                        <X className="w-3 h-3 hover:opacity-80" />
                      </button>
                    ))}

                    {PRESET_LANGUAGES.filter(l => !selectedLanguages.includes(l)).map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => toggleLanguage(lang)}
                        className="px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all border bg-dark-50 text-dark-600 border-dark-200 hover:border-dark-350 cursor-pointer"
                      >
                        + {lang}
                      </button>
                    ))}

                    <div className="flex items-center gap-1 bg-dark-50 border border-dark-200 rounded-full px-3 py-1">
                      <input
                        type="text"
                        placeholder="Other language..."
                        value={customLangInput}
                        onChange={(e) => setCustomLangInput(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCustomLanguage(); } }}
                        className="bg-transparent text-xs font-medium text-dark-800 outline-none w-24"
                      />
                      <button
                        type="button"
                        onClick={addCustomLanguage}
                        className="px-2 py-0.5 bg-primary text-white text-[11px] font-bold rounded-full hover:bg-primary-dark transition-all cursor-pointer"
                      >
                        + Add
                      </button>
                    </div>
                  </div>
                </div>

                {/* Tour Description */}
                <div className="space-y-2 pt-2 border-t border-dark-100">
                  <div className="flex items-center justify-between">
                    <label className="block text-sm font-bold text-dark-800">
                      Tour Description & Highlights *
                    </label>
                    <span
                      className={`text-xs font-bold ${
                        formData.description.trim().length >= 20
                          ? "text-emerald-600"
                          : fieldErrors.description || formData.description.length > 0
                          ? "text-red-600"
                          : "text-dark-400"
                      }`}
                    >
                      {formData.description.trim().length}/20 min characters
                    </span>
                  </div>
                  <textarea 
                    className={`w-full p-4 rounded-2xl outline-none text-dark-950 text-sm h-36 resize-none leading-relaxed border transition-all ${
                      fieldErrors.description
                        ? "bg-red-50/50 border-red-500 ring-2 ring-red-500/20"
                        : formData.description.length > 0 && formData.description.trim().length < 20
                        ? "bg-red-50/30 border-red-400 focus:border-red-500"
                        : "bg-dark-50/50 border-dark-200 focus:border-primary"
                    }`}
                    placeholder="Describe the atmosphere, itinerary highlights, secret photo spots, cultural stories, and what travelers should wear or bring along..."
                    value={formData.description}
                    onChange={e => {
                      setFormData({...formData, description: e.target.value});
                      if (e.target.value.trim().length >= 20) clearFieldError("description");
                    }}
                  />
                  <div className="flex justify-between items-center text-xs">
                    {fieldErrors.description || (formData.description.length > 0 && formData.description.trim().length < 20) ? (
                      <span className="text-red-600 font-semibold flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" />
                        Minimum 20 characters required ({20 - formData.description.trim().length} more needed)
                      </span>
                    ) : (
                      <span className="text-[11px] text-dark-400">Minimum 20 characters</span>
                    )}
                    <span className="text-[11px] text-dark-400">{formData.description.length} characters</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================= STEP 3: PACKAGES & PRICING ================= */}
          {currentStep === 3 && (
            <div className="card p-6 sm:p-8 space-y-6 animate-in fade-in duration-300">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-dark-100 pb-4">
                <div>
                  <div className="flex items-center gap-2 text-primary font-bold text-xs uppercase tracking-wider mb-1">
                    <Layers className="w-4 h-4" /> Step 3 of 5
                  </div>
                  <h2 className="text-xl font-black text-dark-900 font-display">
                    Tour Packages & Tiered Pricing
                  </h2>
                  <p className="text-xs text-dark-500 mt-0.5">
                    Design up to 4 distinct package tiers with custom inclusions and transparent USD earnings.
                  </p>
                </div>

                {packages.length < 4 && (
                  <button
                    type="button"
                    onClick={addPackage}
                    className="btn-primary text-xs flex items-center gap-1.5 py-2.5 px-4 self-start sm:self-auto cursor-pointer shadow-xs"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Package ({packages.length}/4)
                  </button>
                )}
              </div>

              <div className="space-y-6">
                {packages.map((pkg, idx) => (
                  <div 
                    key={pkg.id || idx} 
                    className="p-5 sm:p-6 rounded-3xl bg-dark-50/60 border border-dark-200 space-y-4 hover:border-primary/40 transition-colors shadow-xs"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="w-7 h-7 rounded-xl bg-primary text-white text-xs font-black flex items-center justify-center shadow-xs">
                          #{idx + 1}
                        </span>
                        <span className="text-sm font-black text-dark-900">
                          Package Tier {idx + 1}
                        </span>
                      </div>

                      {packages.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removePackage(idx)}
                          className="text-xs text-red-500 hover:text-red-700 font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Remove Tier
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
                      <div className="sm:col-span-7 md:col-span-8">
                        <label className="block text-xs font-bold text-dark-700 mb-1.5">
                          Package Name *
                        </label>
                        <input
                          type="text"
                          className={`w-full p-3 rounded-xl outline-none text-dark-950 text-sm font-bold border transition-all ${
                            fieldErrors[`pkg_name_${idx}`]
                              ? "bg-red-50/50 border-red-500 ring-2 ring-red-500/20"
                              : "bg-white border-dark-200 focus:border-primary"
                          }`}
                          placeholder="e.g. Standard Walking Tour, Private Van VIP Package"
                          value={pkg.name}
                          onChange={(e) => {
                            updatePackageField(idx, "name", e.target.value);
                            clearFieldError(`pkg_name_${idx}`);
                          }}
                        />
                        {fieldErrors[`pkg_name_${idx}`] && (
                          <p className="text-xs font-semibold text-red-600 mt-1 flex items-center gap-1">
                            <AlertCircle className="w-3.5 h-3.5" /> {fieldErrors[`pkg_name_${idx}`]}
                          </p>
                        )}
                      </div>

                      <div className="sm:col-span-5 md:col-span-4">
                        <label className="block text-xs font-bold text-dark-700 mb-1.5 truncate">
                          Take-Home Payout (USD) *
                        </label>
                        <div className="relative">
                          <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-dark-400" />
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            className={`w-full pl-8 pr-3 py-3 rounded-xl outline-none text-dark-950 text-sm font-black border transition-all ${
                              fieldErrors[`pkg_price_${idx}`]
                                ? "bg-red-50/50 border-red-500 ring-2 ring-red-500/20"
                                : "bg-white border-dark-200 focus:border-primary"
                            }`}
                            placeholder="45.00"
                            value={pkg.priceUSD !== undefined ? pkg.priceUSD : ""}
                            onChange={(e) => {
                              updatePackageField(idx, "priceUSD", e.target.value);
                              clearFieldError(`pkg_price_${idx}`);
                            }}
                          />
                        </div>
                        {fieldErrors[`pkg_price_${idx}`] && (
                          <p className="text-xs font-semibold text-red-600 mt-1 flex items-center gap-1">
                            <AlertCircle className="w-3.5 h-3.5" /> {fieldErrors[`pkg_price_${idx}`]}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Breakdown Card */}
                    <div className="flex flex-wrap items-center justify-between text-xs bg-emerald-50/70 border border-emerald-500/20 p-3 rounded-2xl">
                      <span className="text-dark-700 font-medium">
                        Your Direct Payout (100%): <strong className="text-emerald-700 font-black">${(parseFloat(String(pkg.priceUSD || 0)) || 0).toFixed(2)} USD</strong>
                      </span>
                      <span className="text-dark-600">
                        Tourist Booking Price (+10% platform escrow): <strong className="text-primary font-black">${((parseFloat(String(pkg.priceUSD || 0)) || 0) * 1.10).toFixed(2)} USD</strong>
                      </span>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-dark-700 mb-1">
                        Package Summary Description
                      </label>
                      <input
                        type="text"
                        className="w-full p-2.5 bg-white border border-dark-200 rounded-xl focus:border-primary outline-none text-dark-950 text-xs"
                        placeholder="e.g. Full guided walking tour with public transit pass, bento lunch & admission"
                        value={pkg.description}
                        onChange={(e) => updatePackageField(idx, "description", e.target.value)}
                      />
                    </div>

                    {/* Inclusions & Exclusions */}
                    <div className="pt-2 grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* What's Included */}
                      <div className="p-3.5 bg-emerald-50/40 border border-emerald-500/20 rounded-2xl space-y-2.5">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                            <CheckCircle className="w-3.5 h-3.5 text-emerald-600" /> What&apos;s Included
                          </label>
                          <span className="text-[10px] font-semibold text-emerald-700">
                            {pkg.includes?.length || 0} items
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 min-w-0">
                          <input
                            type="text"
                            className="min-w-0 flex-1 w-full p-2 px-3 bg-white border border-dark-200 rounded-xl focus:border-emerald-500 outline-none text-dark-950 text-xs"
                            placeholder="Type inclusion & press Enter..."
                            value={packagePerkInput[idx] || ""}
                            onChange={(e) => setPackagePerkInput({ ...packagePerkInput, [idx]: e.target.value })}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                addPackageInclude(idx);
                              }
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => addPackageInclude(idx)}
                            className="px-3 py-2 bg-emerald-600 text-white text-xs font-bold rounded-xl hover:bg-emerald-700 transition-all cursor-pointer shrink-0"
                          >
                            + Add
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] text-dark-500 font-medium shrink-0">Presets:</span>
                          <select
                            className="w-full text-[11px] p-1.5 bg-white border border-dark-200 rounded-lg text-dark-700 outline-none focus:border-emerald-500"
                            defaultValue=""
                            onChange={(e) => {
                              if (e.target.value) {
                                addPackageInclude(idx, e.target.value);
                                e.target.value = "";
                              }
                            }}
                          >
                            <option value="" disabled>Select a preset...</option>
                            <option value="Licensed Local Tour Guide">✓ Licensed Local Tour Guide</option>
                            <option value="Public Train / Bus Transit Pass">✓ Public Train / Bus Transit Pass</option>
                            <option value="Private AC Van Transport">✓ Private AC Van Transport</option>
                            <option value="Local Food Tasting / Lunch">✓ Local Food Tasting / Lunch</option>
                            <option value="Temple / Museum Entry Tickets">✓ Temple / Museum Entry Tickets</option>
                            <option value="Bottled Mineral Water">✓ Bottled Mineral Water</option>
                            <option value="Hotel Pickup & Drop-off">✓ Hotel Pickup & Drop-off</option>
                            <option value="Photography Assistance">✓ Photography Assistance</option>
                          </select>
                        </div>

                        {pkg.includes && pkg.includes.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {pkg.includes.map((perk, pIdx) => (
                              <span
                                key={pIdx}
                                className="inline-flex items-center gap-1 text-[11px] bg-white text-emerald-800 border border-emerald-300 px-2.5 py-1 rounded-lg font-medium shadow-2xs"
                              >
                                <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                                <span className="truncate max-w-[150px]">{perk}</span>
                                <button
                                  type="button"
                                  onClick={() => removePackageInclude(idx, pIdx)}
                                  className="text-dark-400 hover:text-red-500 font-bold ml-1 cursor-pointer"
                                >
                                  &times;
                                </button>
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className="text-[10px] text-dark-400 italic pt-1">No inclusions added yet.</p>
                        )}
                      </div>

                      {/* What's NOT Included */}
                      <div className="p-3.5 bg-red-50/40 border border-red-500/20 rounded-2xl space-y-2.5">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold text-red-800 flex items-center gap-1.5">
                            <XCircle className="w-3.5 h-3.5 text-red-500" /> What&apos;s NOT Included
                          </label>
                          <span className="text-[10px] font-semibold text-red-700">
                            {pkg.excludes?.length || 0} items
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 min-w-0">
                          <input
                            type="text"
                            className="min-w-0 flex-1 w-full p-2 px-3 bg-white border border-dark-200 rounded-xl focus:border-red-500 outline-none text-dark-950 text-xs"
                            placeholder="Type exclusion & press Enter..."
                            value={packageExcludeInput[idx] || ""}
                            onChange={(e) => setPackageExcludeInput({ ...packageExcludeInput, [idx]: e.target.value })}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                addPackageExclude(idx);
                              }
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => addPackageExclude(idx)}
                            className="px-3 py-2 bg-red-600 text-white text-xs font-bold rounded-xl hover:bg-red-700 transition-all cursor-pointer shrink-0"
                          >
                            + Add
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] text-dark-500 font-medium shrink-0">Presets:</span>
                          <select
                            className="w-full text-[11px] p-1.5 bg-white border border-dark-200 rounded-lg text-dark-700 outline-none focus:border-red-500"
                            defaultValue=""
                            onChange={(e) => {
                              if (e.target.value) {
                                addPackageExclude(idx, e.target.value);
                                e.target.value = "";
                              }
                            }}
                          >
                            <option value="" disabled>Select a preset...</option>
                            <option value="Personal Shopping Expenses">✕ Personal Shopping Expenses</option>
                            <option value="Alcoholic Beverages">✕ Alcoholic Beverages</option>
                            <option value="Dinner Expenses">✕ Dinner Expenses</option>
                            <option value="Hotel Pick-up & Drop-off">✕ Hotel Pick-up & Drop-off</option>
                            <option value="Gratuities & Tips">✕ Gratuities & Tips</option>
                          </select>
                        </div>

                        {pkg.excludes && pkg.excludes.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {pkg.excludes.map((exItem, eIdx) => (
                              <span
                                key={eIdx}
                                className="inline-flex items-center gap-1 text-[11px] bg-white text-red-800 border border-red-300 px-2.5 py-1 rounded-lg font-medium shadow-2xs"
                              >
                                <XCircle className="w-3 h-3 text-red-500 shrink-0" />
                                <span className="truncate max-w-[150px]">{exItem}</span>
                                <button
                                  type="button"
                                  onClick={() => removePackageExclude(idx, eIdx)}
                                  className="text-dark-400 hover:text-red-900 font-bold ml-1 cursor-pointer"
                                >
                                  &times;
                                </button>
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className="text-[10px] text-dark-400 italic pt-1">No exclusions added yet.</p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Day Promos Section (Optional) */}
              <div className="pt-4 border-t border-dark-100 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-dark-900 flex items-center gap-1.5">
                      <Percent className="w-4 h-4 text-amber-500" /> Custom Day Promos & Discounts
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                        Optional
                      </span>
                    </h3>
                    <p className="text-xs text-dark-500">
                      Offer special discounts on slower weekdays (e.g. 15% OFF Mon–Thu).
                    </p>
                  </div>

                  {promos.length < 3 && (
                    <button
                      type="button"
                      onClick={addPromo}
                      className="btn-secondary text-xs flex items-center gap-1 py-1.5 px-3 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Promo
                    </button>
                  )}
                </div>

                {promos.length > 0 && (
                  <div className="space-y-3">
                    {promos.map((promo, pIdx) => (
                      <div
                        key={promo.id || pIdx}
                        className="p-4 rounded-2xl bg-amber-50/40 border border-amber-200/80 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                            <Tag className="w-3.5 h-3.5 text-amber-600" /> Promo #{pIdx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => removePromo(pIdx)}
                            className="text-xs text-red-500 hover:text-red-700 font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Remove
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="sm:col-span-2">
                            <input
                              type="text"
                              className="w-full p-2.5 bg-white border border-dark-200 rounded-xl focus:border-amber-500 outline-none text-dark-950 text-xs font-medium"
                              placeholder="e.g. Weekday Discovery 15% OFF"
                              value={promo.title}
                              onChange={(e) => updatePromoField(pIdx, "title", e.target.value)}
                            />
                          </div>

                          <div className="relative">
                            <input
                              type="number"
                              min="1"
                              max="90"
                              className="w-full pl-3 pr-8 py-2.5 bg-white border border-dark-200 rounded-xl focus:border-amber-500 outline-none text-dark-950 text-xs font-bold"
                              placeholder="15"
                              value={promo.discountPercent || ""}
                              onChange={(e) => updatePromoField(pIdx, "discountPercent", parseInt(e.target.value) || 0)}
                            />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-dark-400">
                              % OFF
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {ALL_DAYS.map((day) => {
                            const isSelected = promo.daysOfWeek.includes(day);
                            return (
                              <button
                                key={day}
                                type="button"
                                onClick={() => togglePromoDay(pIdx, day)}
                                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all border cursor-pointer ${
                                  isSelected
                                    ? "bg-amber-500 text-white border-amber-500 shadow-xs"
                                    : "bg-white text-dark-600 border-dark-200 hover:border-dark-350"
                                }`}
                              >
                                {day}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Optional Checkout Add-Ons Builder */}
              <div className="pt-6 border-t border-dark-100 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h4 className="text-base font-bold text-dark-900 flex items-center gap-2">
                      <Plus className="w-4 h-4 text-blue-600" /> Optional Checkout Add-Ons
                    </h4>
                    <p className="text-xs text-dark-500">
                      Boost your average booking value by letting travelers add extras at checkout.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setAddOns([
                        ...addOns,
                        {
                          id: `addon_${Date.now()}`,
                          name: "",
                          category: "EXTRA",
                          priceUSD: "15",
                          perPerson: false,
                        },
                      ])
                    }
                    className="px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer self-start"
                  >
                    <Plus className="w-3.5 h-3.5" /> Custom Add-On
                  </button>
                </div>

                {/* Earnings Incentive Tip */}
                <div className="p-3.5 rounded-2xl bg-gradient-to-r from-sky-50 to-blue-50 border border-blue-200/80 text-xs text-blue-900">
                  <span className="font-bold">Guide Tip:</span> Adding transport, local food, or photography add-ons can increase average earnings per booking by <span className="font-extrabold">60–100%</span> without finding extra tourists.
                </div>

                {/* 1-Click Quick Templates */}
                <div className="flex flex-wrap gap-2">
                  {[
                    { name: "Private Transport / Hotel Pickup", category: "TRANSPORT", priceUSD: "25", perPerson: false },
                    { name: "Local Food & Culinary Tasting", category: "FOOD", priceUSD: "15", perPerson: true },
                    { name: "Pro Photography / Drone Session", category: "PHOTO", priceUSD: "20", perPerson: false },
                    { name: "Attraction Entrance Tickets", category: "TICKET", priceUSD: "18", perPerson: true },
                  ].map((tpl) => {
                    const alreadyAdded = addOns.some((a) => a.name === tpl.name);
                    return (
                      <button
                        key={tpl.name}
                        type="button"
                        disabled={alreadyAdded}
                        onClick={() =>
                          setAddOns([
                            ...addOns,
                            {
                              id: `addon_${Date.now()}_${tpl.category.toLowerCase()}`,
                              ...tpl,
                            },
                          ])
                        }
                        className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                          alreadyAdded
                            ? "bg-emerald-50 border-emerald-200 text-emerald-700 cursor-default"
                            : "bg-white border-slate-200 text-slate-700 hover:border-blue-300 hover:bg-blue-50 cursor-pointer"
                        }`}
                      >
                        {alreadyAdded ? `Added: ${tpl.name}` : `+ ${tpl.name} ($${tpl.priceUSD})`}
                      </button>
                    );
                  })}
                </div>

                {addOns.length > 0 && (
                  <div className="space-y-2.5">
                    {addOns.map((addon, aIdx) => (
                      <div
                        key={addon.id}
                        className="p-3 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
                      >
                        <input
                          type="text"
                          placeholder="Add-on name"
                          value={addon.name}
                          onChange={(e) => {
                            const next = [...addOns];
                            next[aIdx].name = e.target.value;
                            setAddOns(next);
                          }}
                          className="input text-xs sm:col-span-5"
                        />
                        <div className="sm:col-span-3 flex items-center gap-1.5">
                          <span className="text-xs font-bold text-slate-500">$</span>
                          <input
                            type="number"
                            min="1"
                            placeholder="Price"
                            value={addon.priceUSD}
                            onChange={(e) => {
                              const next = [...addOns];
                              next[aIdx].priceUSD = e.target.value;
                              setAddOns(next);
                            }}
                            className="input text-xs"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const next = [...addOns];
                            next[aIdx].perPerson = !next[aIdx].perPerson;
                            setAddOns(next);
                          }}
                          className={`sm:col-span-3 px-2.5 py-2 rounded-xl border text-[11px] font-bold cursor-pointer ${
                            addon.perPerson
                              ? "bg-blue-50 border-blue-200 text-blue-700"
                              : "bg-white border-slate-200 text-slate-600"
                          }`}
                        >
                          {addon.perPerson ? "Per Person" : "Per Group"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setAddOns(addOns.filter((_, i) => i !== aIdx))}
                          className="sm:col-span-1 p-2 rounded-xl text-rose-500 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                          title="Remove add-on"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= STEP 4: PHOTOS & MEDIA ================= */}
          {currentStep === 4 && (
            <div className="card p-6 sm:p-8 space-y-6 animate-in fade-in duration-300">
              <div className="border-b border-dark-100 pb-4">
                <div className="flex items-center gap-2 text-primary font-bold text-xs uppercase tracking-wider mb-1">
                  <ImageIcon className="w-4 h-4" /> Step 4 of 5
                </div>
                <h2 className="text-xl font-black text-dark-900 font-display">
                  Tour Photos & Media
                </h2>
                <p className="text-xs text-dark-500 mt-0.5">
                  High-resolution photos showcasing the scenery, food, or experiences travelers will enjoy.
                </p>
              </div>

              <div className="space-y-5">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-bold text-dark-800">
                      Upload Photos * (Max 5 photos)
                    </label>
                    <span className="text-xs font-semibold text-dark-500">
                      {images.length}/5 uploaded
                    </span>
                  </div>

                  <div className="flex items-center justify-center w-full">
                    <label className={`flex flex-col items-center justify-center w-full h-40 border-2 border-dashed rounded-3xl transition-all ${
                      images.length >= 5
                        ? "border-dark-200 bg-dark-50 opacity-60 cursor-not-allowed"
                        : fieldErrors.images
                        ? "border-red-500 bg-red-50/40 ring-2 ring-red-500/20 cursor-pointer"
                        : "border-primary/40 bg-primary/5 hover:bg-primary/10 cursor-pointer"
                    }`}>
                      <div className="flex flex-col items-center justify-center pt-5 pb-6 text-center px-4">
                        <div className="w-12 h-12 rounded-2xl bg-white border border-dark-200 flex items-center justify-center mb-3 shadow-xs">
                          <ImageIcon className="w-6 h-6 text-primary" />
                        </div>
                        <p className="text-sm text-dark-800 font-bold">
                          {images.length >= 5 ? "Maximum 5 photos reached" : "Click or drag photos here to upload"}
                        </p>
                        <p className="text-xs text-dark-400 mt-1">
                          PNG, JPG, or WEBP (auto-compressed for fast loading)
                        </p>
                      </div>
                      <input 
                        type="file" 
                        className="hidden" 
                        multiple 
                        accept="image/*"
                        onChange={handleImageUpload}
                        disabled={images.length >= 5}
                      />
                    </label>
                  </div>
                  {fieldErrors.images && (
                    <p className="text-xs font-semibold text-red-600 mt-2 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" /> {fieldErrors.images}
                    </p>
                  )}
                </div>

                {images.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <label className="block text-xs font-bold text-dark-700">
                      Uploaded Photos Preview (First photo will be your Main Cover):
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                      {images.map((img, idx) => (
                        <div key={idx} className="relative group aspect-square rounded-2xl overflow-hidden border-2 border-dark-200 bg-dark-50 shadow-sm">
                          <img src={img} alt={`Tour Photo ${idx + 1}`} className="w-full h-full object-cover" />
                          
                          {idx === 0 && (
                            <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-md bg-dark-900/80 text-white text-[10px] font-black uppercase tracking-wider backdrop-blur-xs">
                              Cover
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() => removeImage(idx)}
                            className="absolute top-1.5 right-1.5 p-1 rounded-full bg-red-600 text-white opacity-90 hover:opacity-100 shadow-md transition-opacity cursor-pointer"
                            title="Remove photo"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= STEP 5: REVIEW & PUBLISH ================= */}
          {currentStep === 5 && (
            <div className="space-y-6 animate-in fade-in duration-300">
              
              {/* Review Card */}
              <div className="card p-6 sm:p-8 space-y-6">
                <div className="border-b border-dark-100 pb-4">
                  <div className="flex items-center gap-2 text-emerald-600 font-bold text-xs uppercase tracking-wider mb-1">
                    <CheckCircle className="w-4 h-4" /> Step 5 of 5
                  </div>
                  <h2 className="text-xl font-black text-dark-900 font-display">
                    Review Listing & Publish
                  </h2>
                  <p className="text-xs text-dark-500 mt-0.5">
                    Review your tour details before publishing. Travelers will see this listing immediately.
                  </p>
                </div>

                {/* Live Preview Card */}
                <div className="bg-dark-50/70 border border-dark-200 rounded-3xl p-5 sm:p-6 space-y-5">
                  <div className="flex flex-col md:flex-row gap-5">
                    {images[0] ? (
                      <div className="relative w-full md:w-56 h-48 rounded-2xl overflow-hidden border border-dark-200 flex-shrink-0 bg-dark-100">
                        <img src={images[0]} alt="Cover" className="w-full h-full object-cover" />
                        <span className="absolute top-2 left-2 px-2.5 py-1 rounded-full bg-dark-900/80 backdrop-blur-xs text-white text-[10px] font-bold">
                          {formData.category}
                        </span>
                      </div>
                    ) : (
                      <div className="w-full md:w-56 h-48 rounded-2xl bg-dark-200 flex items-center justify-center text-dark-400 flex-shrink-0">
                        <ImageIcon className="w-8 h-8" />
                      </div>
                    )}

                    <div className="space-y-3 flex-grow">
                      <div>
                        <span className="text-xs font-bold text-primary flex items-center gap-1 mb-1">
                          <MapPin className="w-3.5 h-3.5" /> {formData.location}, {formData.country}
                        </span>
                        <h3 className="text-xl font-black text-dark-900 font-display">
                          {formData.title || "Untitled Tour Gig"}
                        </h3>
                      </div>

                      <div className="flex flex-wrap gap-2 text-xs text-dark-600">
                        <span className="inline-flex items-center gap-1 bg-white border border-dark-200 px-2.5 py-1 rounded-lg font-semibold">
                          <Clock className="w-3.5 h-3.5 text-primary" /> {formData.durationHours} Hours
                        </span>
                        <span className="inline-flex items-center gap-1 bg-white border border-dark-200 px-2.5 py-1 rounded-lg font-semibold">
                          <Users className="w-3.5 h-3.5 text-primary" /> Max {formData.maxGroupSize} People
                        </span>
                        <span className="inline-flex items-center gap-1 bg-white border border-dark-200 px-2.5 py-1 rounded-lg font-semibold">
                          <Globe className="w-3.5 h-3.5 text-primary" /> {selectedLanguages.join(", ")}
                        </span>
                      </div>

                      <p className="text-xs text-dark-600 line-clamp-3 leading-relaxed">
                        {formData.description || "No description provided."}
                      </p>
                    </div>
                  </div>

                  {/* Summary Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-dark-200/80 text-xs">
                    <div className="bg-white p-3.5 rounded-2xl border border-dark-200 space-y-1.5">
                      <span className="font-bold text-dark-800 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-primary" /> Hosted Days & Times:
                      </span>
                      <p className="text-dark-600"><strong>Days:</strong> {availableDays.join(", ")}</p>
                      <p className="text-dark-600"><strong>Slots:</strong> {availableTimes.join(", ")}</p>
                      {formData.meetingPoint && (
                        <p className="text-dark-600"><strong>Meeting:</strong> {formData.meetingPoint}</p>
                      )}
                    </div>

                    <div className="bg-white p-3.5 rounded-2xl border border-dark-200 space-y-1.5">
                      <span className="font-bold text-dark-800 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-primary" /> Package Tiers ({packages.length}):
                      </span>
                      <div className="space-y-1">
                        {packages.map((pkg, i) => (
                          <div key={i} className="flex justify-between items-center text-[11px]">
                            <span className="font-semibold text-dark-700">{pkg.name}</span>
                            <span className="font-black text-emerald-700">${parseFloat(String(pkg.priceUSD || 0)).toFixed(2)} USD</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Algorithmic Boost Card */}
                <div className="p-4 sm:p-5 rounded-3xl border-2 border-secondary/30 bg-secondary/5 relative overflow-hidden space-y-3">
                  <div className="flex justify-between items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <Rocket className="w-5 h-5 text-secondary shrink-0" />
                        <h3 className="text-sm sm:text-base font-black text-dark-900">
                          Algorithmic Boost (Featured Ranking)
                        </h3>
                        <span className="text-[10px] font-black uppercase tracking-wider bg-secondary/20 text-secondary px-2 py-0.5 rounded-full whitespace-nowrap">
                          Recommended
                        </span>
                      </div>
                      <p className="text-xs text-dark-600 leading-relaxed">
                        Pay a one-time <strong>${CONFIG.FEATURED_GIG_PRICE} USD</strong> promotion fee to boost your gig to the top of the search &amp; explore results for 7 days.
                      </p>
                    </div>

                    <label className="relative inline-flex items-center cursor-pointer shrink-0">
                      <input 
                        type="checkbox" 
                        className="sr-only peer"
                        checked={boostAlgorithm}
                        onChange={() => setBoostAlgorithm(!boostAlgorithm)}
                      />
                      <div className="w-11 h-6 bg-dark-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-secondary"></div>
                    </label>
                  </div>

                  {boostAlgorithm && (
                    <div className="bg-white/80 p-3 rounded-xl border border-secondary/20 flex items-start gap-2 text-xs text-dark-700">
                      <Info className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
                      <span>
                        Your GuideBloc Wallet will prompt a confirmation for <strong>${CONFIG.FEATURED_GIG_PRICE} USD</strong> after clicking Publish.
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

        </div>

        {/* STICKY BOTTOM NAVIGATION BAR */}
        <div className="sticky bottom-16 sm:bottom-4 z-30 bg-white/95 backdrop-blur-md p-3.5 sm:p-4 rounded-3xl border border-dark-200 shadow-xl flex items-center justify-between gap-3 sm:gap-4">
          <button
            type="button"
            onClick={handlePrevStep}
            disabled={currentStep === 1 || isCreating}
            className={`px-5 py-3 rounded-2xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
              currentStep === 1
                ? "opacity-40 cursor-not-allowed bg-dark-50 text-dark-400"
                : "bg-dark-100 hover:bg-dark-200 text-dark-800"
            }`}
          >
            <ArrowLeft className="w-4 h-4" /> Back
          </button>

          <div className="text-center hidden sm:block">
            <span className="text-xs font-bold text-dark-500">
              Step {currentStep} of 5: <span className="text-dark-900">{WIZARD_STEPS[currentStep - 1].title}</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            {currentStep < 5 ? (
              <button
                type="button"
                onClick={handleNextStep}
                className="btn-primary py-3 px-6 rounded-2xl text-xs font-bold flex items-center gap-2 shadow-md shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all cursor-pointer"
              >
                Continue to {WIZARD_STEPS[currentStep].title} <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleCreate()}
                disabled={isCreating || !hasWallet}
                className={`py-3 px-8 rounded-2xl text-xs font-black flex items-center gap-2 transition-all shadow-xl cursor-pointer ${
                  (isCreating || !hasWallet)
                    ? "opacity-50 cursor-not-allowed bg-dark-300 text-white"
                    : boostAlgorithm
                    ? "bg-secondary hover:bg-secondary-dark text-white shadow-secondary/20 hover:scale-[1.02] active:scale-95"
                    : "btn-primary shadow-primary/20 hover:scale-[1.02] active:scale-95"
                }`}
              >
                {isCreating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> {editGigId ? "Saving Changes..." : "Publishing Gig..."}
                  </>
                ) : boostAlgorithm ? (
                  <>
                    <Rocket className="w-4 h-4" /> Pay ${CONFIG.FEATURED_GIG_PRICE} USD & {editGigId ? "Save & Boost" : "Publish Boosted"}
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-4 h-4" /> {editGigId ? "Save Changes" : "Publish Tour Gig"}
                  </>
                )}
              </button>
            )}
          </div>
        </div>

      </div>

      {/* Boost Payment Modal */}
      {pendingBoostGigId && !activatingBoost && (
        <PaymentModal
          isOpen={true}
          onClose={handleBoostSkipped}
          amount={CONFIG.FEATURED_GIG_PRICE}
          token="USDC"
          gigTitle="Gig Boost — 7 Days Featured"
          bookingDate={new Date().toISOString().slice(0, 10)}
          bookingId={`BOOST_${pendingBoostGigId.slice(-6)}`}
          onConfirm={handleBoostConfirmed}
        />
      )}

      {activatingBoost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-dark-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl p-6 max-w-xs w-full text-center shadow-2xl">
            <Loader2 className="w-8 h-8 animate-spin text-primary mx-auto mb-3" />
            <p className="font-semibold text-dark-900 text-sm">Activating boost...</p>
            <p className="text-xs text-dark-400 mt-1">Confirming payment and updating ranking</p>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

export default function CreateGigPage() {
  return (
    <Suspense
      fallback={
        <DashboardLayout role="guide">
          <div className="p-12 text-center text-dark-500 text-sm">Loading tour editor...</div>
        </DashboardLayout>
      }
    >
      <CreateGigContent />
    </Suspense>
  );
}
