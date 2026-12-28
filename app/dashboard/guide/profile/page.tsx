"use client";
 
import DashboardLayout from "@/components/layout/DashboardLayout";
import { useSession } from "next-auth/react";
import { Save, Loader2, Shield, Trash2, Plus, CheckCircle2, Award } from "lucide-react";
import { useState, useEffect } from "react";
import toast from "react-hot-toast";
import { cn } from "@/lib/utils";
import DotsLoader from "@/components/ui/DotsLoader";
import { COUNTRIES } from "@/lib/countries";
import { SocialLinksInputs } from "@/components/profile/SocialLinks";
import ProfileLinkInput from "@/components/profile/ProfileLinkInput";
import { uploadImageFile } from "@/lib/uploadImage";
import RankBadge from "@/components/gamification/RankBadge";
 
export default function GuideProfilePage() {
  const { data: session, update: updateSession } = useSession();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [country, setCountry] = useState("");
  const [avatar, setAvatar] = useState<string | null>(null);
  const [instagramUrl, setInstagramUrl] = useState("");
  const [facebookUrl, setFacebookUrl] = useState("");
  const [xUrl, setXUrl] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  
  // Verification states
  const [passportNumber, setPassportNumber] = useState("");
  const [passportPhoto, setPassportPhoto] = useState<string | null>(null);
  const [idCardNumber, setIdCardNumber] = useState("");
  const [idCardPhoto, setIdCardPhoto] = useState<string | null>(null);
  const [verificationStatus, setVerificationStatus] = useState("NONE");
  const [verificationRejectReason, setVerificationRejectReason] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  // Local Tourism Guide License (separate from KYC identity)
  const [localLicenseStatus, setLocalLicenseStatus] = useState("NONE");
  const [localLicenseNumber, setLocalLicenseNumber] = useState("");
  const [localLicenseLabel, setLocalLicenseLabel] = useState("Licensed Local Guide (HPI)");
  const [isTrustLessonCert, setIsTrustLessonCert] = useState(false);
  const [savingLicense, setSavingLicense] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [xp, setXp] = useState(0);
  const [level, setLevel] = useState(1);
 
  useEffect(() => {
    fetchProfile();
  }, []);
 
  const fetchProfile = async () => {
    try {
      const res = await fetch("/api/users/profile");
      if (res.ok) {
        const data = await res.json();
        setName(data.name || "");
        setUsername(data.username || "");
        setXp(Number(data.xp) || 0);
        setLevel(Number(data.level) || 1);
        setBio(data.bio || "");
        setCountry(data.country || "");
        setAvatar(data.avatar || null);
        setInstagramUrl(data.instagramUrl || "");
        setFacebookUrl(data.facebookUrl || "");
        setXUrl(data.xUrl || "");
        setLinkedinUrl(data.linkedinUrl || "");
        setPassportNumber(data.passportNumber || "");
        setPassportPhoto(data.passportPhoto || null);
        setIdCardNumber(data.idCardNumber || "");
        setIdCardPhoto(data.idCardPhoto || null);
        setVerificationStatus(data.verificationStatus || "NONE");
        setVerificationRejectReason(data.verificationRejectReason || null);
        setLocalLicenseStatus(data.localLicenseStatus || "NONE");
        setLocalLicenseNumber(data.localLicenseNumber || "");
        const loadedLabel = data.localLicenseLabel || "Licensed Local Guide (HPI)";
        setLocalLicenseLabel(loadedLabel);
        if (loadedLabel.includes("Platform Trust Lesson")) {
          setIsTrustLessonCert(true);
        }
      } else {
        toast.error("Failed to load profile details");
      }
    } catch (err) {
      console.error(err);
      toast.error("Error loading profile");
    } finally {
      setLoading(false);
    }
  };
 
  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/users/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          name, 
          username,
          bio, 
          country, 
          avatar,
          instagramUrl,
          facebookUrl,
          xUrl,
          linkedinUrl,
          passportNumber,
          idCardNumber
        }),
      });
 
      if (res.ok) {
        const updated = await res.json().catch(() => null);
        if (updated?.username) setUsername(updated.username);
        toast.success("Profile updated successfully!");
        import("@/lib/notifications").then(({ pushNotification }) =>
          pushNotification({
            title: "Profile Saved",
            message: "Your tour guide profile changes have been saved.",
            type: "success",
          })
        );
        await updateSession();
      } else {
        const errData = await res.json().catch(() => null);
        toast.error(errData?.message || "Failed to update profile");
      }
    } catch (err) {
      console.error(err);
      toast.error("Something went wrong");
    } finally {
      setSaving(false);
    }
  };

  const handleStartVerification = async () => {
    if (!idCardNumber || !idCardPhoto) {
      toast.error("Please fill in ID card number and upload a photograph");
      return;
    }
    setIsVerifying(true);
    try {
      const res = await fetch("/api/users/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          verificationStatus: "PENDING",
          idCardNumber,
          idCardPhoto,
        }),
      });

      if (res.ok) {
        setVerificationStatus("PENDING");
        setVerificationRejectReason(null);
        toast.success("Documents submitted successfully! Waiting for Admin approval.");
        await updateSession();
      } else {
        toast.error("Failed to submit verification documents");
      }
    } catch (err) {
      console.error(err);
      toast.error("Verification connection error");
    } finally {
      setIsVerifying(false);
    }
  };
  const handleResetVerification = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/users/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          verificationStatus: "NONE",
          verificationRejectReason: null,
        }),
      });
      if (res.ok) {
        setVerificationStatus("NONE");
        setVerificationRejectReason(null);
        toast.success("Verification state reset successfully!");
        await updateSession();
      } else {
        toast.error("Failed to reset verification");
      }
    } catch (err) {
      console.error(err);
      toast.error("Error resetting verification");
    } finally {
      setLoading(false);
    }
  };
 
  return (
    <DashboardLayout role="guide">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-dark-900">Profile</h1>
          <p className="text-dark-500">Edit your public profile and identity credentials</p>
        </div>
        
        {loading ? (
          <div className="card p-12 text-center text-dark-500">Loading profile...</div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            {/* Left Column (2/3): Personal Details Card */}
            <div className="card p-6 space-y-5 lg:col-span-2">
              <div className="flex items-center gap-4 pb-4 border-b border-dark-100">
                <div className="relative group cursor-pointer">
                  {avatar ? (
                    <img src={avatar} alt="Profile Photo" className="w-16 h-16 rounded-full object-cover border border-dark-200" />
                  ) : (
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xl font-bold">
                      {name ? name[0] : "?"}
                    </div>
                  )}
                  <label className="absolute inset-0 bg-black/40 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-[10px] font-semibold cursor-pointer">
                    Edit
                    <input 
                      type="file" 
                      accept="image/*" 
                      className="hidden" 
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const tid = toast.loading("Uploading profile photo...");
                        try {
                          const url = await uploadImageFile(file, "avatars", { maxWidth: 600 });
                          setAvatar(url);
                          toast.success("Profile photo uploaded!", { id: tid });
                        } catch (err: any) {
                          toast.error(err?.message || "Failed to upload photo", { id: tid });
                        }
                      }}
                    />
                  </label>
                </div>
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-dark-900">Personal Information</h3>
                    <RankBadge level={level} xp={xp} />
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                      {xp.toLocaleString()} XP
                    </span>
                  </div>
                  <p className="text-xs text-dark-400">Upload profile photo by hovering and clicking &quot;Edit&quot;</p>
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-dark-700 mb-1.5">Full Name</label>
                <input 
                  className="input" 
                  value={name} 
                  onChange={(e) => setName(e.target.value)} 
                  placeholder="Full Name"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-dark-700 mb-1.5">Bio</label>
                <textarea 
                  className="input min-h-[100px]" 
                  value={bio} 
                  onChange={(e) => setBio(e.target.value)} 
                  placeholder="Write your professional bio..."
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-dark-700 mb-1.5">Country</label>
                <select 
                  className="input" 
                  value={country} 
                  onChange={(e) => setCountry(e.target.value)}
                >
                  <option value="">Select Country</option>
                  {COUNTRIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <ProfileLinkInput
                rolePath="guides"
                username={username}
                setUsername={setUsername}
              />

              <SocialLinksInputs
                instagramUrl={instagramUrl}
                setInstagramUrl={setInstagramUrl}
                facebookUrl={facebookUrl}
                setFacebookUrl={setFacebookUrl}
                xUrl={xUrl}
                setXUrl={setXUrl}
                linkedinUrl={linkedinUrl}
                setLinkedinUrl={setLinkedinUrl}
              />
              <button 
                onClick={handleSave}
                disabled={saving}
                className="btn-primary flex items-center gap-2 py-2.5 px-5 disabled:opacity-50 cursor-pointer"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Changes
              </button>
            </div>

            {/* Right Column (1/3): Identity Verification & Local Guide License */}
            <div className="space-y-6">
              {/* Identity Verification Card */}
              <div className="card p-6 space-y-5">
              <div className="flex items-center gap-4 pb-2 border-b border-dark-100">
                <Shield className="w-6 h-6 text-primary animate-pulse" />
                <div>
                  <h3 className="font-bold text-dark-900 font-display">Identity Verification</h3>
                  <p className="text-xs text-dark-400">Verify your Government ID or Passport documents</p>
                </div>
              </div>

              {/* Status Badge */}
              <div className="flex items-center justify-between p-3.5 rounded-xl border border-dark-200 bg-dark-50/50">
                <span className="text-xs font-bold text-dark-600 uppercase tracking-wider">Verification Status</span>
                <span className={cn(
                  "text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider",
                  verificationStatus === "APPROVED" ? "bg-green-100 text-green-700" :
                  verificationStatus === "PENDING" ? "bg-yellow-100 text-yellow-700 animate-pulse" :
                  verificationStatus === "REJECTED" ? "bg-red-100 text-red-700" :
                  "bg-dark-100 text-dark-600"
                )}>
                  {verificationStatus || "NOT VERIFIED"}
                </span>
              </div>

              {verificationStatus === "REJECTED" && verificationRejectReason && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 leading-relaxed font-medium">
                  <strong>Verification failed:</strong> {verificationRejectReason} Please check the inputs and upload clear document photos to try again.
                </div>
              )}

              {verificationStatus === "APPROVED" && (
                <div className="p-4 bg-green-50 border border-green-200 rounded-2xl flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-green-800 text-sm">Identity Verified Successfully</h4>
                    <p className="text-xs text-green-600 mt-0.5 leading-relaxed">
                      Your identity documents have been checked and approved by system verification.
                    </p>
                  </div>
                </div>
              )}

              {(verificationStatus === "NONE" || verificationStatus === "REJECTED") && (
                <div className="space-y-4">
                  {/* Government ID Card */}
                  <div className="p-4 border border-dark-200 rounded-2xl bg-white space-y-3.5 max-w-md mx-auto w-full">
                    <h4 className="font-bold text-dark-800 text-sm">Government ID Verification</h4>
                    <input 
                      type="text"
                      className="input text-xs"
                      value={idCardNumber}
                      onChange={e => setIdCardNumber(e.target.value)}
                      placeholder="Government ID / National ID Number"
                    />
                    
                    <div className="border border-dashed border-dark-300 rounded-xl p-4 flex flex-col items-center justify-center text-center cursor-pointer hover:bg-dark-50 transition-colors relative min-h-[120px]">
                      {idCardPhoto ? (
                        <>
                          <img src={idCardPhoto} alt="ID Document Preview" className="absolute inset-0 w-full h-full object-cover rounded-xl" />
                          <button 
                            type="button" 
                            onClick={(e) => { e.stopPropagation(); setIdCardPhoto(null); }}
                            className="absolute top-2 right-2 bg-red-650 hover:bg-red-800 text-white rounded-full p-1 shadow-md z-10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : (
                        <label className="flex flex-col items-center justify-center cursor-pointer w-full h-full">
                          <Plus className="w-5 h-5 text-dark-400 mb-1" />
                          <span className="text-[10px] font-bold text-dark-500 uppercase tracking-wider">Upload ID Photo</span>
                          <input 
                            type="file" 
                            accept="image/*" 
                            className="hidden" 
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              const tid = toast.loading("Uploading ID photo...");
                              try {
                                const url = await uploadImageFile(file, "kyc", { maxWidth: 1400 });
                                setIdCardPhoto(url);
                                toast.success("ID photo uploaded!", { id: tid });
                              } catch (err: any) {
                                toast.error(err?.message || "Failed to upload ID photo", { id: tid });
                              }
                            }}
                          />
                        </label>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleStartVerification}
                    disabled={!idCardNumber || !idCardPhoto || isVerifying}
                    className="w-full btn-primary py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 shadow-md disabled:opacity-50 cursor-pointer"
                  >
                    {isVerifying ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" /> Analyzing Documents...
                      </>
                    ) : (
                      <>
                        <Shield className="w-4 h-4" /> Submit Documents for Verification
                      </>
                    )}
                  </button>
                </div>
              )}

              {verificationStatus === "PENDING" && (
                <div className="p-8 text-center space-y-4 border border-dark-100 rounded-2xl bg-dark-50/20">
                  <div className="w-12 h-12 bg-primary/10 text-primary rounded-full flex items-center justify-center mx-auto">
                    <DotsLoader size="lg" />
                  </div>
                  <div>
                    <h4 className="font-bold text-dark-900 text-sm">Verification Pending Approval</h4>
                    <p className="text-xs text-dark-500 mt-1 max-w-xs mx-auto leading-relaxed">
                      Please wait while the Super Admin reviews your uploaded identity documents. This process usually takes up to 24 hours.
                    </p>
                    <button
                      onClick={handleResetVerification}
                      className="text-xs text-primary hover:underline font-semibold mt-4 block mx-auto cursor-pointer"
                    >
                      Cancel & Reset Verification
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Official Local Tourism License Card (Separate from KYC Identity) */}
            <div className="card p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-dark-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-700 flex items-center justify-center">
                    <Award className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-dark-900 text-base">
                      Official Local Guide License
                    </h3>
                    <p className="text-xs text-dark-500">
                      Submit your regional/national tour guide license (e.g. HPI) to earn a separate Licensed Local Guide badge.
                    </p>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                    localLicenseStatus === "APPROVED"
                      ? "bg-amber-500/15 text-amber-800 border border-amber-500/30"
                      : localLicenseStatus === "PENDING"
                      ? "bg-blue-500/10 text-blue-700"
                      : localLicenseStatus === "REJECTED"
                      ? "bg-rose-500/10 text-rose-700"
                      : "bg-dark-100 text-dark-600"
                  }`}
                >
                  {localLicenseStatus === "APPROVED"
                    ? "License Verified"
                    : localLicenseStatus === "PENDING"
                    ? "Pending Review"
                    : localLicenseStatus === "REJECTED"
                    ? "Rejected"
                    : "Not Submitted"}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3">
                <div>
                  <label className="block text-xs font-bold text-dark-700 mb-1">
                    License / Certification Number
                  </label>
                  <input
                    type="text"
                    value={localLicenseNumber}
                    onChange={(e) => setLocalLicenseNumber(e.target.value)}
                    placeholder="e.g. HPI-JKT-2026-0142"
                    className="w-full px-3 py-2.5 bg-dark-50 border border-dark-200 rounded-xl text-xs font-mono outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-dark-700 mb-1">
                    License Title / Association
                  </label>
                  <input
                    type="text"
                    value={localLicenseLabel}
                    onChange={(e) => setLocalLicenseLabel(e.target.value)}
                    placeholder="Licensed Local Guide (HPI)"
                    className="w-full px-3 py-2.5 bg-dark-50 border border-dark-200 rounded-xl text-xs outline-none focus:border-primary"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-blue-50/60 border border-blue-200/80 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isTrustLessonCert}
                  onChange={(e) => setIsTrustLessonCert(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-blue-300 text-primary focus:ring-primary cursor-pointer"
                />
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-dark-900">
                      Certification from Platform Trust Lesson
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold">
                      +150 EXP Bonus
                    </span>
                  </div>
                  <p className="text-[11px] text-dark-500">
                    Check this if your certificate was earned through Platform Trust Lesson to receive bonus EXP points.
                  </p>
                </div>
              </label>

              <button
                type="button"
                disabled={savingLicense || !localLicenseNumber.trim()}
                onClick={async () => {
                  setSavingLicense(true);
                  try {
                    const res = await fetch("/api/users/profile", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        localLicenseNumber: localLicenseNumber.trim(),
                        localLicenseLabel: localLicenseLabel.trim() || "Licensed Local Guide (HPI)",
                        localLicenseStatus: "PENDING",
                        isTrustLessonCert,
                      }),
                    });
                    if (!res.ok) throw new Error("Failed to submit license");
                    const updated = await res.json().catch(() => null);
                    setLocalLicenseStatus("PENDING");
                    if (updated?.xpAwarded) {
                      toast.success("Local guide license submitted! +150 EXP earned from Platform Trust Lesson.");
                    } else {
                      toast.success("Local guide license submitted for Admin review!");
                    }
                  } catch {
                    toast.error("Failed to submit local guide license");
                  } finally {
                    setSavingLicense(false);
                  }
                }}
                className="btn-primary px-5 py-2.5 text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {savingLicense ? <Loader2 className="w-4 h-4 animate-spin" /> : <Award className="w-4 h-4" />}
                Submit Local License for Review
              </button>
            </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
