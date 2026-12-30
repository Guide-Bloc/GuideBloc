import { jsPDF } from "jspdf";
import fs from "fs";
import path from "path";

interface ReceiptBookingPayload {
  id: string;
  bookingDate: string;
  endDate?: string | null;
  bookingTime: string;
  groupSize: number;
  totalPriceUSD: number;
  paymentNetwork: string;
  txHash: string;
  paymentMethod?: string;
  selectedAddOns?: { name: string; totalUSD?: number; priceUSD?: number }[] | null;
  gig: {
    title: string;
    location: string;
  };
  tourist: {
    name: string;
    email: string;
  };
}

/**
 * Generates an A4 PDF Receipt for a successfully funded tour escrow.
 * Header & Footer feature background.jpeg with dark overlay for maximum white text contrast.
 * Logo uses logo.png badge (without redundant 'GUIDEBLOC.' text).
 */
export function generateReceiptPdf(booking: ReceiptBookingPayload): Buffer {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  // Color Palette (GuideBloc Ocean Blue & Deep Navy)
  const primaryColor = { r: 29, g: 78, b: 216 }; // Blue 700 (#1d4ed8)
  const darkColor = { r: 15, g: 23, b: 42 };    // Slate 900
  const lightGray = { r: 100, g: 116, b: 139 }; // Slate 500
  const bgLight = { r: 248, g: 250, b: 252 };   // Slate 50

  // 1. Draw Header Background Image (newly generated receipt-banner.jpg) with Dark Overlay Tint
  try {
    let bgPath = path.join(process.cwd(), "public/assets/receipt-banner.jpg");
    if (!fs.existsSync(bgPath)) {
      bgPath = path.join(process.cwd(), "public/assets/background.jpg");
    }
    if (fs.existsSync(bgPath)) {
      const bgBuffer = fs.readFileSync(bgPath);
      const bgBase64 = `data:image/jpeg;base64,${bgBuffer.toString("base64")}`;
      doc.addImage(bgBase64, "JPEG", 0, 0, 210, 44);
    }
  } catch (err) {
    console.error("Error embedding background image in PDF header:", err);
  }

  // Draw Dark Navy Overlay Filter over Header Image for crisp white text contrast
  try {
    doc.setFillColor(15, 23, 42);
    const gState = new (doc as any).GState({ opacity: 0.6 });
    doc.setGState(gState);
    doc.rect(0, 0, 210, 44, "F");
    doc.setGState(new (doc as any).GState({ opacity: 1.0 }));
  } catch {
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, 210, 44, "F");
  }

  // 2. Draw logo.png Image in Header
  let logoDrawn = false;
  try {
    const logoPath = path.join(process.cwd(), "public/assets/logo.png");
    if (fs.existsSync(logoPath)) {
      const logoBuffer = fs.readFileSync(logoPath);
      const logoBase64 = `data:image/png;base64,${logoBuffer.toString("base64")}`;
      doc.addImage(logoBase64, "PNG", 15, 9, 26, 26);
      logoDrawn = true;
    }
  } catch (err) {
    console.error("Error embedding logo.png in PDF receipt:", err);
  }

  const textX = logoDrawn ? 46 : 15;

  // Header Subtitle Text (Crisp White on Dark Background)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  doc.text("Protected Travel & Local Guide Platform", textX, 20.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(226, 232, 240);
  doc.text("https://guidebloc.com", textX, 26.5);

  // Header Right: Title & Receipt Metadata
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(255, 255, 255);
  doc.text("PAYMENT RECEIPT", 195 - 65, 19.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(226, 232, 240);
  doc.text(`Receipt ID: ${booking.id.toUpperCase()}`, 195 - 65, 25.5);
  doc.text(`Date: ${new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}`, 195 - 65, 30.5);

  // 3. Billing & Payment Method Section Box
  doc.setFillColor(bgLight.r, bgLight.g, bgLight.b);
  doc.rect(15, 50, 180, 32, "F");
  doc.setDrawColor(226, 232, 240);
  doc.rect(15, 50, 180, 32, "D");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(darkColor.r, darkColor.g, darkColor.b);
  doc.text("Billed To:", 20, 56);
  doc.text("Payment & Protection Details:", 110, 56);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text(booking.tourist.name, 20, 62);
  doc.text(booking.tourist.email, 20, 67);

  const pMethod = booking.paymentMethod || "GuideBloc Protected Checkout";

  doc.text(`Method: ${pMethod}`, 110, 62);
  doc.text(`Protection: 100% Escrow Protected`, 110, 67);
  doc.text(`Status: Confirmed & Protected`, 110, 72);

  // 4. Booking Itemized Table
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(primaryColor.r, primaryColor.g, primaryColor.b);
  doc.text("BOOKING DETAILS", 15, 92);

  // Table Header
  doc.setFillColor(primaryColor.r, primaryColor.g, primaryColor.b);
  doc.rect(15, 96, 180, 8, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text("Tour Description / Package", 20, 101.5);
  doc.text("Date & Time", 102, 101.5);
  doc.text("Guests", 148, 101.5);
  doc.text("Amount (USD)", 170, 101.5);

  // Table Row
  doc.setFont("helvetica", "normal");
  doc.setTextColor(darkColor.r, darkColor.g, darkColor.b);
  const titleText = booking.gig.title.length > 38 ? `${booking.gig.title.substring(0, 35)}...` : booking.gig.title;
  doc.text(titleText, 20, 111);

  const dateObj = new Date(booking.bookingDate);
  const formattedDate = isNaN(dateObj.getTime())
    ? booking.bookingDate
    : dateObj.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
  const endObj = booking.endDate ? new Date(booking.endDate) : null;
  const formattedEnd =
    endObj && !isNaN(endObj.getTime()) && endObj.toDateString() !== dateObj.toDateString()
      ? ` - ${endObj.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
      : "";
  
  doc.text(`${formattedDate}${formattedEnd} ${booking.bookingTime ? '· ' + booking.bookingTime : ''}`, 102, 111);
  doc.text(booking.groupSize.toString(), 151, 111);
  doc.text(`$${booking.totalPriceUSD.toFixed(2)}`, 170, 111);

  if (Array.isArray(booking.selectedAddOns) && booking.selectedAddOns.length > 0) {
    doc.setFontSize(7.5);
    doc.setTextColor(lightGray.r, lightGray.g, lightGray.b);
    const addOnSummary = booking.selectedAddOns
      .map((a) => `${a.name} (+$${Number(a.totalUSD ?? a.priceUSD ?? 0).toFixed(2)})`)
      .join(", ");
    const truncated = addOnSummary.length > 78 ? `${addOnSummary.slice(0, 75)}...` : addOnSummary;
    doc.text(`Add-Ons: ${truncated}`, 20, 114.5);
    doc.setFontSize(8.5);
    doc.setTextColor(darkColor.r, darkColor.g, darkColor.b);
  }

  doc.setDrawColor(226, 232, 240);
  doc.line(15, 116, 195, 116);

  // Summary Totals Box
  const summaryX = 128;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("Subtotal:", summaryX, 125);
  doc.text(`$${booking.totalPriceUSD.toFixed(2)} USD`, 170, 125);
  
  doc.text("Processing Fee:", summaryX, 130);
  doc.text("$0.00 (Covered)", 170, 130);

  doc.setFillColor(primaryColor.r, primaryColor.g, primaryColor.b);
  doc.rect(123, 135, 72, 8.5, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.text("Total Paid:", 128, 140.5);
  doc.text(`$${booking.totalPriceUSD.toFixed(2)} USD`, 166, 140.5);

  // 5. Escrow Protection & Verification Section
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(darkColor.r, darkColor.g, darkColor.b);
  doc.text("ESCROW PROTECTION & VERIFICATION", 15, 160);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(lightGray.r, lightGray.g, lightGray.b);
  doc.text("This receipt confirms your booking payment is confirmed and safely held under GuideBloc Escrow", 15, 166);
  doc.text("Protection. Funds are released to your local guide only after your tour is completed.", 15, 170);

  // Verification Reference Card
  doc.setFillColor(bgLight.r, bgLight.g, bgLight.b);
  doc.rect(15, 176, 180, 14, "F");
  doc.setDrawColor(226, 232, 240);
  doc.rect(15, 176, 180, 14, "D");
  doc.setFont("helvetica", "bold");
  doc.setTextColor(darkColor.r, darkColor.g, darkColor.b);
  doc.text("Verification Reference:", 20, 182);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(primaryColor.r, primaryColor.g, primaryColor.b);
  doc.text(booking.txHash, 20, 186);

  // 6. Draw Footer Background Image (receipt-banner.jpg) with Dark Overlay Tint
  try {
    let bgPath = path.join(process.cwd(), "public/assets/receipt-banner.jpg");
    if (!fs.existsSync(bgPath)) {
      bgPath = path.join(process.cwd(), "public/assets/background.jpg");
    }
    if (fs.existsSync(bgPath)) {
      const bgBuffer = fs.readFileSync(bgPath);
      const bgBase64 = `data:image/jpeg;base64,${bgBuffer.toString("base64")}`;
      doc.addImage(bgBase64, "JPEG", 0, 267, 210, 30);
    }
  } catch (err) {
    doc.setFillColor(darkColor.r, darkColor.g, darkColor.b);
    doc.rect(0, 267, 210, 30, "F");
  }

  // Dark Navy Overlay Tint over Footer
  try {
    doc.setFillColor(15, 23, 42);
    const gState = new (doc as any).GState({ opacity: 0.72 });
    doc.setGState(gState);
    doc.rect(0, 267, 210, 30, "F");
    doc.setGState(new (doc as any).GState({ opacity: 1.0 }));
  } catch {
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 267, 210, 30, "F");
  }

  // Footer text over dark background banner
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text("© 2026 GuideBloc. · Protected Travel & Local Guide Platform · All rights reserved.", 15, 277);
  doc.text("Support: support@guidebloc.com | Thank you for exploring with GuideBloc.!", 15, 282);

  const arrayBuffer = doc.output("arraybuffer");
  return Buffer.from(arrayBuffer);
}
