import { jsPDF } from "jspdf";
import { DECLARATION_CLAUSES, type DeclarationDetails } from "@/lib/declaration";

export interface DeclarationPdfInput {
    bookingId: string;
    fullName: string;
    email: string;
    mobileNo: string;
    aadhaarNo?: string;
    seatNumber?: string;
    transportMode?: string;
    tripTitle: string;
    tripDestination?: string;
    tripDates?: string;
    hasAadhaarFront: boolean;
    hasAadhaarBack: boolean;
    hasPassportPhoto: boolean;
    details?: DeclarationDetails;
}

interface LoadedImage {
    dataUrl: string;
    format: "JPEG" | "PNG";
    width: number;
    height: number;
}

async function fetchImageDataUrl(
    url: string,
    maxDimension = 1200,
    circularCrop = false
): Promise<LoadedImage | null> {
    try {
        const res = await fetch(url, { credentials: "include" });
        if (!res.ok) return null;

        const blob = await res.blob();
        const objectUrl = URL.createObjectURL(blob);

        try {
            const img = await new Promise<HTMLImageElement>((resolve, reject) => {
                const el = new Image();
                el.onload = () => resolve(el);
                el.onerror = () => reject(new Error("Image decode failed"));
                el.src = objectUrl;
            });

            const naturalWidth = img.naturalWidth || img.width || 1;
            const naturalHeight = img.naturalHeight || img.height || 1;
            const scale = Math.min(1, maxDimension / Math.max(naturalWidth, naturalHeight));
            const targetWidth = Math.max(1, Math.round(naturalWidth * scale));
            const targetHeight = Math.max(1, Math.round(naturalHeight * scale));

            const canvas = document.createElement("canvas");
            canvas.width = circularCrop ? Math.min(targetWidth, targetHeight) : targetWidth;
            canvas.height = circularCrop ? Math.min(targetWidth, targetHeight) : targetHeight;

            const ctx = canvas.getContext("2d");
            if (!ctx) return null;

            if (circularCrop) {
                const size = canvas.width;
                const srcSide = Math.min(naturalWidth, naturalHeight);
                const sx = (naturalWidth - srcSide) / 2;
                const sy = (naturalHeight - srcSide) / 2;

                ctx.clearRect(0, 0, size, size);
                ctx.save();
                ctx.beginPath();
                ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
                ctx.closePath();
                ctx.clip();
                ctx.drawImage(img, sx, sy, srcSide, srcSide, 0, 0, size, size);
                ctx.restore();

                return {
                    dataUrl: canvas.toDataURL("image/png"),
                    format: "PNG",
                    width: size,
                    height: size,
                };
            }

            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, targetWidth, targetHeight);
            ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

            return {
                dataUrl: canvas.toDataURL("image/jpeg", 0.92),
                format: "JPEG",
                width: targetWidth,
                height: targetHeight,
            };
        } finally {
            URL.revokeObjectURL(objectUrl);
        }
    } catch {
        return null;
    }
}

function fitIntoBox(
    imgW: number,
    imgH: number,
    boxX: number,
    boxY: number,
    boxW: number,
    boxH: number
): { x: number; y: number; w: number; h: number } {
    const ratio = Math.min(boxW / imgW, boxH / imgH);
    const w = imgW * ratio;
    const h = imgH * ratio;
    return {
        x: boxX + (boxW - w) / 2,
        y: boxY + (boxH - h) / 2,
        w,
        h,
    };
}

function formatAadhaarDisplay(raw?: string): string {
    const digits = String(raw || "").replace(/\D/g, "");
    if (digits.length === 12) {
        return `${digits.slice(0, 4)} ${digits.slice(4, 8)} ${digits.slice(8, 12)}`;
    }
    return raw?.trim() || "Submitted";
}

function sanitizeFilename(raw: string): string {
    return (
        raw
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/(^-|-$)/g, "")
            .slice(0, 40) || "traveler"
    );
}

function drawSectionHeading(
    doc: jsPDF,
    num: string,
    title: string,
    x: number,
    y: number,
    width: number,
    rightMeta?: string
) {
    doc.setFillColor(217, 119, 6);
    doc.rect(x, y - 3.2, 2.2, 3.6, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`${num}  ${title}`, x + 4.5, y);

    if (rightMeta) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.8);
        doc.setTextColor(71, 85, 105);
        doc.text(rightMeta, x + width, y, { align: "right" });
    }

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.35);
    doc.line(x, y + 2, x + width, y + 2);
}

/**
 * Generate a clean, spacious A4 PDF Self-Declaration:
 * Editorial letterhead -> Top Aadhaar Front/Back -> Traveler Details & Passport Photo -> Undertaking -> Ink Signatures.
 */
export async function downloadDeclarationPdf(
    input: DeclarationPdfInput
): Promise<void> {
    const assetBase = `/api/bookings/${encodeURIComponent(input.bookingId)}/declaration-assets`;

    const [logoImg, frontImg, backImg, photoImg] = await Promise.all([
        fetchImageDataUrl("/images/logo.png", 320, true),
        input.hasAadhaarFront
            ? fetchImageDataUrl(`${assetBase}?asset=front`)
            : Promise.resolve(null),
        input.hasAadhaarBack
            ? fetchImageDataUrl(`${assetBase}?asset=back`)
            : Promise.resolve(null),
        input.hasPassportPhoto
            ? fetchImageDataUrl(`${assetBase}?asset=photo`, 700)
            : Promise.resolve(null),
    ]);

    const doc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
    });

    const pageWidth = 210;
    const margin = 15;
    const contentWidth = pageWidth - margin * 2; // 180mm

    // Top subtle gold accent rule
    doc.setFillColor(217, 119, 6);
    doc.rect(margin, 9, contentWidth, 1, "F");

    // Clean White Editorial Letterhead
    if (logoImg) {
        doc.addImage(logoImg.dataUrl, logoImg.format, margin, 13.5, 14, 14);
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.3);
        doc.circle(margin + 7, 13.5 + 7, 7, "S");
    }

    const brandX = logoImg ? margin + 17.5 : margin;
    doc.setTextColor(15, 23, 42);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text("CONSOUL INDIA", brandX, 18.5);

    doc.setTextColor(180, 83, 9);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.2);
    doc.text("TRAVELER SELF-DECLARATION & RISK UNDERTAKING", brandX, 23.2);

    doc.setTextColor(100, 116, 139);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.2);
    doc.text(
        "consoulindia.social   |   Pan-India Youth & Institute Expeditions",
        brandX,
        27.3
    );

    // Header right metadata
    doc.setTextColor(71, 85, 105);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.text(`Booking ID: ${input.bookingId}`, margin + contentWidth, 17.5, {
        align: "right",
    });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.2);
    if (input.tripDates) {
        doc.text(`Trip Dates: ${input.tripDates}`, margin + contentWidth, 22, {
            align: "right",
        });
    }
    doc.text(
        `Issued: ${new Date().toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        })}`,
        margin + contentWidth,
        input.tripDates ? 26.2 : 22,
        { align: "right" }
    );

    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.4);
    doc.line(margin, 31.5, margin + contentWidth, 31.5);

    // 01. TOP SECTION — VERIFIED AADHAAR CARD FIRST
    let y = 39;
    drawSectionHeading(
        doc,
        "01",
        "IDENTITY VERIFICATION — AADHAAR CARD",
        margin,
        y,
        contentWidth,
        `Aadhaar No: ${formatAadhaarDisplay(input.aadhaarNo)}`
    );

    y += 5.5;
    const cardGap = 8;
    const cardW = (contentWidth - cardGap) / 2; // 86mm
    const cardH = 39;

    const aadhaarSides: { label: string; img: LoadedImage | null; x: number }[] = [
        { label: "FRONT SIDE", img: frontImg, x: margin },
        { label: "BACK SIDE", img: backImg, x: margin + cardW + cardGap },
    ];

    for (const side of aadhaarSides) {
        doc.setDrawColor(203, 213, 225);
        doc.setFillColor(250, 250, 250);
        doc.setLineWidth(0.3);
        doc.roundedRect(side.x, y, cardW, cardH, 1.8, 1.8, "FD");

        doc.setFont("helvetica", "bold");
        doc.setFontSize(6.5);
        doc.setTextColor(100, 116, 139);
        doc.text(side.label, side.x + 3.5, y + 4.8);

        if (side.img) {
            const fitted = fitIntoBox(
                side.img.width,
                side.img.height,
                side.x + 3,
                y + 6.5,
                cardW - 6,
                cardH - 9
            );
            doc.addImage(side.img.dataUrl, "JPEG", fitted.x, fitted.y, fitted.w, fitted.h);
        } else {
            doc.setFont("helvetica", "italic");
            doc.setFontSize(7.5);
            doc.setTextColor(148, 163, 184);
            doc.text("Document Not Attached", side.x + cardW / 2, y + cardH / 2 + 2, {
                align: "center",
            });
        }
    }

    y += cardH + 9;

    // 02. JUST BELOW AADHAAR — CLEAN KEY-VALUE DETAILS + PASSPORT PHOTO
    drawSectionHeading(
        doc,
        "02",
        "TRAVELER DETAILS & PHOTOGRAPH",
        margin,
        y,
        contentWidth
    );

    y += 5.5;
    const photoBoxW = 39;
    const photoBoxH = 48;
    const detailsW = contentWidth - photoBoxW - 9; // 132mm
    const photoX = margin + detailsW + 9;

    // Passport Photo Card (Clean Mat Frame)
    doc.setDrawColor(148, 163, 184);
    doc.setFillColor(255, 255, 255);
    doc.setLineWidth(0.35);
    doc.roundedRect(photoX, y, photoBoxW, photoBoxH, 1.8, 1.8, "FD");

    if (photoImg) {
        const fitted = fitIntoBox(
            photoImg.width,
            photoImg.height,
            photoX + 2.5,
            y + 2.5,
            photoBoxW - 5,
            photoBoxH - 9
        );
        doc.addImage(photoImg.dataUrl, "JPEG", fitted.x, fitted.y, fitted.w, fitted.h);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(6);
        doc.setTextColor(100, 116, 139);
        doc.text("PASSPORT PHOTO", photoX + photoBoxW / 2, y + photoBoxH - 2.3, {
            align: "center",
        });
    } else {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7);
        doc.setTextColor(100, 116, 139);
        doc.text("AFFIX PASSPORT", photoX + photoBoxW / 2, y + 21, { align: "center" });
        doc.text("PHOTOGRAPH", photoX + photoBoxW / 2, y + 25.5, { align: "center" });
        doc.setFont("helvetica", "normal");
        doc.setFontSize(6.3);
        doc.text("(3.5 cm x 4.5 cm)", photoX + photoBoxW / 2, y + 30.2, { align: "center" });
    }

    // Airy Horizontal Rule-Separated Rows (4 rows x 12mm = 48mm)
    const rowH = 12;
    const halfColW = (detailsW - 6) / 2;
    const rightColX = margin + halfColW + 6;

    const drawField = (
        fx: number,
        fy: number,
        fw: number,
        label: string,
        value?: string
    ) => {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(6.5);
        doc.setTextColor(100, 116, 139);
        doc.text(label, fx, fy + 3.5);

        if (value && value.trim()) {
            doc.setFont("helvetica", "normal");
            doc.setFontSize(8.5);
            doc.setTextColor(15, 23, 42);
            const singleLine = doc.splitTextToSize(value.trim(), fw - 1)[0] || "";
            doc.text(singleLine, fx, fy + 8.5);
        } else {
            doc.setDrawColor(203, 213, 225);
            doc.setLineWidth(0.25);
            doc.line(fx, fy + 9, fx + fw - 4, fy + 9);
        }

        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.22);
        doc.line(fx, fy + rowH, fx + fw, fy + rowH);
    };

    const seatLabel =
        [
            input.seatNumber ? `Seat ${input.seatNumber}` : "",
            input.transportMode ? input.transportMode.toUpperCase() : "",
        ]
            .filter(Boolean)
            .join("  •  ") || "Standard Allocation";

    const expeditionText = [input.tripTitle, input.tripDestination]
        .filter(Boolean)
        .join("  —  ");

    const guardianContact = [
        input.details?.parentGuardianName?.trim(),
        input.details?.emergencyContactName?.trim(),
        input.details?.emergencyContactPhone?.trim(),
    ]
        .filter(Boolean)
        .join(" • ");

    const addressPlace = [
        input.details?.address?.trim(),
        input.details?.place?.trim(),
    ]
        .filter(Boolean)
        .join(", ");

    // Row 1
    drawField(margin, y, halfColW, "FULL NAME", input.fullName);
    drawField(rightColX, y, halfColW, "MOBILE NUMBER", input.mobileNo);
    // Row 2
    drawField(margin, y + rowH, halfColW, "EMAIL ADDRESS", input.email);
    drawField(rightColX, y + rowH, halfColW, "SEAT & TRANSPORT", seatLabel);
    // Row 3 (Full width so trip title + route breathe without truncation)
    drawField(margin, y + rowH * 2, detailsW, "EXPEDITION & DESTINATION", expeditionText);
    // Row 4
    drawField(
        margin,
        y + rowH * 3,
        halfColW,
        "GUARDIAN / EMERGENCY CONTACT",
        guardianContact
    );
    drawField(
        rightColX,
        y + rowH * 3,
        halfColW,
        "CITY & RESIDENTIAL ADDRESS",
        addressPlace
    );

    y += photoBoxH + 10;

    // 03. DECLARATION & INDEMNITY CLAUSES
    drawSectionHeading(
        doc,
        "03",
        "SELF-DECLARATION, MISHAPPENING & NATURAL CALAMITY UNDERTAKING",
        margin,
        y,
        contentWidth
    );

    y += 6.5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.2);
    doc.setTextColor(30, 41, 59);
    const introText = `I, ${input.fullName} (Booking Ref: ${input.bookingId}), solemnly affirm and agree to the following undertaking for "${input.tripTitle}":`;
    const introLines = doc.splitTextToSize(introText, contentWidth);
    doc.text(introLines, margin, y);
    y += introLines.length * 4 + 2.5;

    for (const clause of DECLARATION_CLAUSES) {
        if (y > 236) {
            doc.addPage();
            doc.setFillColor(217, 119, 6);
            doc.rect(margin, 9, contentWidth, 1, "F");
            y = 18;
        }

        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(15, 23, 42);
        doc.text(clause.title, margin, y);
        y += 3.8;

        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.6);
        doc.setTextColor(51, 65, 85);
        const lines = doc.splitTextToSize(clause.text, contentWidth - 2);
        doc.text(lines, margin + 2, y);
        y += lines.length * 3.5 + 3.2;
    }

    // 04. OPEN MINIMALIST INK SIGNATURE SECTION
    if (y > 244) {
        doc.addPage();
        doc.setFillColor(217, 119, 6);
        doc.rect(margin, 9, contentWidth, 1, "F");
        y = 24;
    } else {
        y = Math.max(y + 4, 245);
    }

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.35);
    doc.line(margin, y, margin + contentWidth, y);

    const sigGap = 16;
    const sigW = (contentWidth - sigGap) / 2; // 82mm each
    const sigLineY = y + 20;

    // Left Signature (Traveler)
    doc.setDrawColor(100, 116, 139);
    doc.setLineWidth(0.35);
    doc.line(margin, sigLineY, margin + sigW, sigLineY);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.8);
    doc.setTextColor(15, 23, 42);
    doc.text("Traveler Signature (Sign Manually in Ink)", margin, sigLineY + 4.5);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.2);
    doc.setTextColor(71, 85, 105);
    doc.text(
        `Name: ${input.fullName}     •     Date: ____ / ____ / 202__`,
        margin,
        sigLineY + 9
    );

    // Right Signature (Guardian / Emergency)
    const sigRightX = margin + sigW + sigGap;
    doc.setDrawColor(100, 116, 139);
    doc.line(sigRightX, sigLineY, sigRightX + sigW, sigLineY);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.8);
    doc.setTextColor(15, 23, 42);
    doc.text("Parent / Guardian / Emergency Signature", sigRightX, sigLineY + 4.5);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.2);
    doc.setTextColor(71, 85, 105);
    doc.text(
        `Place: ${input.details?.place?.trim() || "______________"}     •     Phone: ${input.details?.emergencyContactPhone?.trim() || "____________"}`,
        sigRightX,
        sigLineY + 9
    );

    // Footer instruction
    doc.setTextColor(100, 116, 139);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.8);
    doc.text(
        "consoulindia.social   •   Print this single-page sheet, sign manually with blue/black ink, and upload a clear photo in My Trips.",
        pageWidth / 2,
        287,
        { align: "center" }
    );

    const filename = `CONSOUL-Declaration-${sanitizeFilename(input.fullName)}.pdf`;
    doc.save(filename);
}
