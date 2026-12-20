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
    width: number;
    height: number;
}

async function fetchImageAsJpegDataUrl(
    url: string,
    maxDimension = 1200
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
            canvas.width = targetWidth;
            canvas.height = targetHeight;

            const ctx = canvas.getContext("2d");
            if (!ctx) return null;

            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, targetWidth, targetHeight);
            ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

            return {
                dataUrl: canvas.toDataURL("image/jpeg", 0.9),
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

function sanitizeFilename(raw: string): string {
    return raw
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "")
        .slice(0, 40) || "traveler";
}

/**
 * Generate and download an A4 PDF Self-Declaration placing Aadhaar first on top,
 * followed by traveler details + pasted passport photo, indemnity clauses, and manual signature boxes.
 */
export async function downloadDeclarationPdf(
    input: DeclarationPdfInput
): Promise<void> {
    const assetBase = `/api/bookings/${encodeURIComponent(input.bookingId)}/declaration-assets`;

    const [logoImg, frontImg, backImg, photoImg] = await Promise.all([
        fetchImageAsJpegDataUrl("/images/logo.png", 320),
        input.hasAadhaarFront ? fetchImageAsJpegDataUrl(`${assetBase}?asset=front`) : Promise.resolve(null),
        input.hasAadhaarBack ? fetchImageAsJpegDataUrl(`${assetBase}?asset=back`) : Promise.resolve(null),
        input.hasPassportPhoto ? fetchImageAsJpegDataUrl(`${assetBase}?asset=photo`, 700) : Promise.resolve(null),
    ]);

    const doc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
    });

    const pageWidth = 210;
    const margin = 12;
    const contentWidth = pageWidth - margin * 2; // 186mm

    // Outer page border frame
    doc.setDrawColor(30, 41, 59);
    doc.setLineWidth(0.5);
    doc.rect(8, 8, 194, 281);

    // Header band
    doc.setFillColor(17, 24, 39);
    doc.rect(8, 8, 194, 23, "F");
    doc.setFillColor(217, 119, 6);
    doc.rect(8, 30.2, 194, 1.2, "F");

    if (logoImg) {
        doc.addImage(logoImg.dataUrl, "JPEG", 12, 11, 16, 16);
    }

    const titleX = logoImg ? 32 : 13;
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text("CONSOUL INDIA", titleX, 17);

    doc.setTextColor(251, 191, 36);
    doc.setFontSize(8.5);
    doc.text("TRAVELER SELF-DECLARATION, INDEMNITY & RISK UNDERTAKING", titleX, 22.5);

    doc.setTextColor(203, 213, 225);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.text("consoulindia.social  |  Pan-India Youth & Institute Community Expeditions", titleX, 27.5);

    // Right metadata in header
    doc.setTextColor(248, 250, 252);
    doc.setFontSize(7.5);
    doc.text(`Booking ID: ${input.bookingId}`, 198, 15.5, { align: "right" });
    doc.text(
        `Generated: ${new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}`,
        198,
        20.5,
        { align: "right" }
    );
    if (input.tripDates) {
        doc.text(`Trip Dates: ${input.tripDates}`, 198, 25.5, { align: "right" });
    }

    let y = 35;

    // 1. TOP SECTION — AADHAAR CARD FIRST
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.3);
    doc.rect(margin, y, contentWidth, 6, "FD");

    doc.setTextColor(15, 23, 42);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.text("1. VERIFIED IDENTITY DOCUMENT — AADHAAR CARD", margin + 2.5, y + 4.2);

    const aadhaarDisplay = input.aadhaarNo?.trim()
        ? `Aadhaar No: ${input.aadhaarNo.trim()}`
        : "Aadhaar No: Submitted";
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(aadhaarDisplay, margin + contentWidth - 2.5, y + 4.2, { align: "right" });

    y += 7.5;
    const cardW = (contentWidth - 6) / 2; // 90mm each
    const cardH = 42;

    const aadhaarBoxes: { label: string; img: LoadedImage | null; x: number }[] = [
        { label: "Aadhaar Front Side", img: frontImg, x: margin },
        { label: "Aadhaar Back Side", img: backImg, x: margin + cardW + 6 },
    ];

    for (const box of aadhaarBoxes) {
        doc.setDrawColor(148, 163, 184);
        doc.setFillColor(255, 255, 255);
        doc.rect(box.x, y, cardW, cardH, "FD");

        doc.setTextColor(71, 85, 105);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7);
        doc.text(box.label.toUpperCase(), box.x + 2, y + 3.8);

        if (box.img) {
            const fitted = fitIntoBox(
                box.img.width,
                box.img.height,
                box.x + 1.5,
                y + 5,
                cardW - 3,
                cardH - 6.5
            );
            doc.addImage(box.img.dataUrl, "JPEG", fitted.x, fitted.y, fitted.w, fitted.h);
        } else {
            doc.setTextColor(148, 163, 184);
            doc.setFont("helvetica", "italic");
            doc.setFontSize(8);
            doc.text("Image Not Attached", box.x + cardW / 2, y + cardH / 2 + 1, {
                align: "center",
            });
        }
    }

    y += cardH + 4;

    // 2. JUST BELOW AADHAAR — TRAVELER DETAILS & PASSPORT PHOTO BOX
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.rect(margin, y, contentWidth, 6, "FD");

    doc.setTextColor(15, 23, 42);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.text("2. TRAVELER DETAILS & PASSPORT SIZE PHOTOGRAPH", margin + 2.5, y + 4.2);

    y += 7.5;
    const photoColW = 40; // 35x45mm frame inside 40mm column
    const detailsColW = contentWidth - photoColW - 4; // 142mm
    const section2H = 50;

    // Passport Photo Box (Right side)
    const photoBoxX = margin + detailsColW + 4;
    doc.setDrawColor(30, 41, 59);
    doc.setFillColor(255, 255, 255);
    doc.rect(photoBoxX, y, photoColW, section2H, "FD");

    if (photoImg) {
        const fitted = fitIntoBox(
            photoImg.width,
            photoImg.height,
            photoBoxX + 1.5,
            y + 1.5,
            photoColW - 3,
            section2H - 7
        );
        doc.addImage(photoImg.dataUrl, "JPEG", fitted.x, fitted.y, fitted.w, fitted.h);
        doc.setTextColor(21, 128, 61);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(6.5);
        doc.text("TRAVELER PHOTOGRAPH", photoBoxX + photoColW / 2, y + section2H - 2, {
            align: "center",
        });
    } else {
        doc.setTextColor(100, 116, 139);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.5);
        doc.text("AFFIX PASSPORT", photoBoxX + photoColW / 2, y + 21, { align: "center" });
        doc.text("SIZE PHOTO HERE", photoBoxX + photoColW / 2, y + 25.5, { align: "center" });
        doc.setFont("helvetica", "normal");
        doc.setFontSize(6.5);
        doc.text("(3.5 cm x 4.5 cm)", photoBoxX + photoColW / 2, y + 30.5, { align: "center" });
    }

    // Details Grid (Left side)
    const rows: [string, string, string, string][] = [
        [
            "Full Name",
            input.fullName || "-",
            "Mobile No",
            input.mobileNo || "-",
        ],
        [
            "Email Address",
            input.email || "-",
            "Trip Name",
            input.tripTitle || "-",
        ],
        [
            "Destination",
            input.tripDestination || "-",
            "Seat / Mode",
            [input.seatNumber ? `Seat ${input.seatNumber}` : "", input.transportMode]
                .filter(Boolean)
                .join(" / ") || "Standard",
        ],
        [
            "Guardian Name",
            input.details?.parentGuardianName?.trim() || "______________________",
            "Emergency Ph",
            [
                input.details?.emergencyContactName?.trim(),
                input.details?.emergencyContactPhone?.trim(),
            ]
                .filter(Boolean)
                .join(" - ") || "______________________",
        ],
        [
            "Address",
            input.details?.address?.trim() ||
                "____________________________________________________________",
            "Place / City",
            input.details?.place?.trim() || "______________",
        ],
    ];

    const rowH = section2H / rows.length; // 10mm per row
    const col1W = detailsColW * 0.54;
    const col2W = detailsColW - col1W;

    rows.forEach(([labelA, valA, labelB, valB], idx) => {
        const ry = y + idx * rowH;
        doc.setDrawColor(203, 213, 225);
        doc.rect(margin, ry, col1W, rowH);
        doc.rect(margin + col1W, ry, col2W, rowH);

        doc.setTextColor(100, 116, 139);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(6.5);
        doc.text(labelA.toUpperCase(), margin + 2, ry + 3.4);
        doc.text(labelB.toUpperCase(), margin + col1W + 2, ry + 3.4);

        doc.setTextColor(15, 23, 42);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.text(doc.splitTextToSize(valA, col1W - 4)[0] || "", margin + 2, ry + 7.6);
        doc.text(doc.splitTextToSize(valB, col2W - 4)[0] || "", margin + col1W + 2, ry + 7.6);
    });

    y += section2H + 4;

    // 3. DECLARATION & INDEMNITY CLAUSES
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.rect(margin, y, contentWidth, 6, "FD");
    doc.setTextColor(15, 23, 42);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.text(
        "3. DECLARATION REGARDING CIRCUMSTANCES, MISHAPPENINGS & NATURAL CALAMITIES",
        margin + 2.5,
        y + 4.2
    );

    y += 8.5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(30, 41, 59);
    const intro = `I, ${input.fullName}, bearing Booking ID ${input.bookingId}, hereby declare and undertake as follows for my journey "${input.tripTitle}":`;
    const introLines = doc.splitTextToSize(intro, contentWidth);
    doc.text(introLines, margin, y);
    y += introLines.length * 3.8 + 1.5;

    for (const clause of DECLARATION_CLAUSES) {
        if (y > 246) {
            doc.addPage();
            doc.setDrawColor(30, 41, 59);
            doc.setLineWidth(0.5);
            doc.rect(8, 8, 194, 281);
            y = 16;
        }

        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.8);
        doc.setTextColor(15, 23, 42);
        doc.text(clause.title, margin, y);
        y += 3.5;

        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.5);
        doc.setTextColor(51, 65, 85);
        const lines = doc.splitTextToSize(clause.text, contentWidth);
        doc.text(lines, margin, y);
        y += lines.length * 3.3 + 2.2;
    }

    // Ensure enough room at bottom for signatures
    if (y > 244) {
        doc.addPage();
        doc.setDrawColor(30, 41, 59);
        doc.setLineWidth(0.5);
        doc.rect(8, 8, 194, 281);
        y = 20;
    } else {
        y = Math.max(y + 2, 244);
    }

    // 4. MANUAL SIGNATURE SECTION
    const sigBoxW = (contentWidth - 6) / 2;
    const sigBoxH = 26;

    doc.setDrawColor(100, 116, 139);
    doc.setFillColor(255, 255, 255);
    doc.rect(margin, y, sigBoxW, sigBoxH, "FD");
    doc.rect(margin + sigBoxW + 6, y, sigBoxW, sigBoxH, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(15, 23, 42);
    doc.text("TRAVELER MANUAL SIGNATURE (SIGN WITH PEN)", margin + 3, y + 4.5);
    doc.text(
        "PARENT / GUARDIAN / EMERGENCY SIGNATURE",
        margin + sigBoxW + 9,
        y + 4.5
    );

    doc.setDrawColor(148, 163, 184);
    doc.line(margin + 3, y + 17.5, margin + sigBoxW - 3, y + 17.5);
    doc.line(
        margin + sigBoxW + 9,
        y + 17.5,
        margin + sigBoxW * 2 + 3,
        y + 17.5
    );

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(71, 85, 105);
    doc.text(
        `Name: ${input.fullName}    Date: ____/____/202__`,
        margin + 3,
        y + 22.5
    );
    doc.text(
        `Place: ${input.details?.place?.trim() || "______________"}    Ph: ${input.details?.emergencyContactPhone?.trim() || "____________"}`,
        margin + sigBoxW + 9,
        y + 22.5
    );

    // Footer bar inside border
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(7);
    doc.text(
        "Instructions: Print this declaration, sign manually in blue/black ink, and upload a clear photo back in My Trips on consoulindia.social.",
        pageWidth / 2,
        285.5,
        { align: "center" }
    );

    const filename = `CONSOUL-Declaration-${sanitizeFilename(input.fullName)}.pdf`;
    doc.save(filename);
}
