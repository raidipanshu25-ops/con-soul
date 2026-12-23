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
    hasSignature?: boolean;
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
    options?: { circularLogoCrop?: boolean; losslessPng?: boolean }
): Promise<LoadedImage | null> {
    const circularLogoCrop = Boolean(options?.circularLogoCrop);
    const losslessPng = Boolean(options?.losslessPng);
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
            canvas.width = circularLogoCrop ? Math.min(targetWidth, targetHeight) : targetWidth;
            canvas.height = circularLogoCrop ? Math.min(targetWidth, targetHeight) : targetHeight;

            const ctx = canvas.getContext("2d");
            if (!ctx) return null;

            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = "high";

            if (circularLogoCrop) {
                const size = canvas.width;
                // Trim ~1.4% (~7.2px on 512x512) to strip white/grey exterior fringe and land squarely on the solid black outer ring
                const minSide = Math.min(naturalWidth, naturalHeight);
                const trim = minSide * 0.014;
                const srcSide = minSide - trim * 2;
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

            if (losslessPng) {
                return {
                    dataUrl: canvas.toDataURL("image/png"),
                    format: "PNG",
                    width: targetWidth,
                    height: targetHeight,
                };
            }

            return {
                dataUrl: canvas.toDataURL("image/jpeg", 0.95),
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

function drawMonochromeSectionHeading(
    doc: jsPDF,
    title: string,
    x: number,
    y: number,
    width: number,
    rightMeta?: string
) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(0, 0, 0);
    doc.text(title, x, y);

    if (rightMeta) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(38, 38, 38);
        doc.text(rightMeta, x + width, y, { align: "right" });
    }

    // Consistent 2mm gap from title baseline to crisp black hairline rule
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.3);
    doc.line(x, y + 2, x + width, y + 2);
}

/**
 * Generate a strictly monochrome, clean A4 legal Self-Declaration PDF:
 * Website-matched header (circular logo + CONSOUL) -> Top Aadhaar Front/Back ->
 * Details & Passport Photo -> Risk/Calamity Indemnity Clauses -> Manual Signature Lines.
 */
export async function downloadDeclarationPdf(
    input: DeclarationPdfInput
): Promise<void> {
    const assetBase = `/api/bookings/${encodeURIComponent(input.bookingId)}/declaration-assets`;

    const [logoImg, frontImg, backImg, photoImg, signatureImg] = await Promise.all([
        fetchImageDataUrl("/images/logo.png", 320, { circularLogoCrop: true }),
        input.hasAadhaarFront
            ? fetchImageDataUrl(`${assetBase}?asset=front`, 1600)
            : Promise.resolve(null),
        input.hasAadhaarBack
            ? fetchImageDataUrl(`${assetBase}?asset=back`, 1600)
            : Promise.resolve(null),
        input.hasPassportPhoto
            ? fetchImageDataUrl(`${assetBase}?asset=photo`, 1200)
            : Promise.resolve(null),
        input.hasSignature
            ? fetchImageDataUrl(`${assetBase}?asset=signature`, 2000, { losslessPng: true })
            : Promise.resolve(null),
    ]);

    const doc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
    });

    const pageWidth = 210;
    const margin = 16;
    const contentWidth = pageWidth - margin * 2; // 178mm

    // Website Header Brand Lockup: Circular Logo + CONSOUL (black only, no extra subtitles)
    if (logoImg) {
        doc.addImage(logoImg.dataUrl, logoImg.format, margin, 13, 12, 12);
    }

    const brandX = logoImg ? margin + 15.5 : margin;
    doc.setTextColor(0, 0, 0);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.text("CONSOUL INDIA", brandX, 20.8);

    // Minimal Right Header: Reference Metadata Only (Title shifted centered below the black border line)
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(50, 50, 50);
    const issuedDate = new Date().toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
    doc.text(`Booking ID: ${input.bookingId}   |   Date: ${issuedDate}`, margin + contentWidth, 18.2, {
        align: "right",
    });
    if (input.tripDates) {
        doc.text(`Trip Dates: ${input.tripDates}`, margin + contentWidth, 22.8, {
            align: "right",
        });
    }

    // Crisp monochrome header separator
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.5);
    doc.line(margin, 29, margin + contentWidth, 29);

    // Centered Title right below the black border line
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11.5);
    doc.setTextColor(0, 0, 0);
    doc.text("TRAVELLER SELF-DECLARATION FORM", pageWidth / 2, 36.5, {
        align: "center",
    });

    // 1. TOP SECTION — AADHAAR CARD FIRST
    let y = 45;
    drawMonochromeSectionHeading(
        doc,
        "1. IDENTITY VERIFICATION (AADHAAR CARD)",
        margin,
        y,
        contentWidth,
        `Aadhaar No: ${formatAadhaarDisplay(input.aadhaarNo)}`
    );

    // 6.5mm gap from heading baseline (4.5mm below rule) to cards
    y += 6.5;
    const cardGap = 8;
    const cardW = (contentWidth - cardGap) / 2; // 85mm
    const cardH = 38;

    const aadhaarSides: { label: string; img: LoadedImage | null; x: number }[] = [
        { label: "FRONT SIDE", img: frontImg, x: margin },
        { label: "BACK SIDE", img: backImg, x: margin + cardW + cardGap },
    ];

    for (const side of aadhaarSides) {
        doc.setDrawColor(23, 23, 23);
        doc.setFillColor(255, 255, 255);
        doc.setLineWidth(0.25);
        doc.rect(side.x, y, cardW, cardH, "FD");

        doc.setFont("helvetica", "bold");
        doc.setFontSize(6.8);
        doc.setTextColor(0, 0, 0);
        doc.text(side.label, side.x + 3, y + 4.5);

        if (side.img) {
            const fitted = fitIntoBox(
                side.img.width,
                side.img.height,
                side.x + 3,
                y + 6.8,
                cardW - 6,
                cardH - 9
            );
            doc.addImage(side.img.dataUrl, side.img.format, fitted.x, fitted.y, fitted.w, fitted.h);
        } else {
            doc.setFont("helvetica", "italic");
            doc.setFontSize(7.5);
            doc.setTextColor(115, 115, 115);
            doc.text("Not Attached", side.x + cardW / 2, y + cardH / 2 + 2, {
                align: "center",
            });
        }
    }

    y += cardH + 9; // y = 92.5mm

    // 2. TRAVELER DETAILS & PASSPORT PHOTOGRAPH
    drawMonochromeSectionHeading(
        doc,
        "2. TRAVELER DETAILS & PHOTOGRAPH",
        margin,
        y,
        contentWidth
    );

    y += 6.5; // y = 99mm
    const photoBoxW = 38;
    const photoBoxH = 48;
    const detailsW = contentWidth - photoBoxW - 10; // 130mm
    const photoX = margin + detailsW + 10;

    // Pure Black Bordered Passport Photo Box
    doc.setDrawColor(0, 0, 0);
    doc.setFillColor(255, 255, 255);
    doc.setLineWidth(0.3);
    doc.rect(photoX, y, photoBoxW, photoBoxH, "FD");

    if (photoImg) {
        const fitted = fitIntoBox(
            photoImg.width,
            photoImg.height,
            photoX + 2.5,
            y + 2.5,
            photoBoxW - 5,
            photoBoxH - 9
        );
        doc.addImage(photoImg.dataUrl, photoImg.format, fitted.x, fitted.y, fitted.w, fitted.h);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(6.2);
        doc.setTextColor(0, 0, 0);
        doc.text("PASSPORT PHOTO", photoX + photoBoxW / 2, y + photoBoxH - 2.3, {
            align: "center",
        });
    } else {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7);
        doc.setTextColor(0, 0, 0);
        doc.text("AFFIX PASSPORT", photoX + photoBoxW / 2, y + 21, { align: "center" });
        doc.text("PHOTOGRAPH", photoX + photoBoxW / 2, y + 25.5, { align: "center" });
        doc.setFont("helvetica", "normal");
        doc.setFontSize(6.5);
        doc.setTextColor(64, 64, 64);
        doc.text("(3.5 cm x 4.5 cm)", photoX + photoBoxW / 2, y + 30.2, { align: "center" });
    }

    // Monochrome Horizontal-Rule Field Rows (4 rows x 12mm = 48mm)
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
        // Subheading label at +3.6mm, 4.6mm gap to value baseline at +8.2mm, 3.8mm to hairline divider
        doc.setFont("helvetica", "bold");
        doc.setFontSize(6.5);
        doc.setTextColor(64, 64, 64);
        doc.text(label, fx, fy + 3.6);

        if (value && value.trim()) {
            doc.setFont("helvetica", "normal");
            doc.setFontSize(8.5);
            doc.setTextColor(0, 0, 0);
            const singleLine = doc.splitTextToSize(value.trim(), fw - 1)[0] || "";
            doc.text(singleLine, fx, fy + 8.2);
        } else {
            doc.setDrawColor(163, 163, 163);
            doc.setLineWidth(0.2);
            doc.line(fx, fy + 8.8, fx + fw - 4, fy + 8.8);
        }

        doc.setDrawColor(212, 212, 212);
        doc.setLineWidth(0.22);
        doc.line(fx, fy + rowH, fx + fw, fy + rowH);
    };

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

    drawField(margin, y, halfColW, "FULL NAME", input.fullName);
    drawField(rightColX, y, halfColW, "MOBILE NUMBER", input.mobileNo);

    drawField(margin, y + rowH, detailsW, "EMAIL ADDRESS", input.email);

    drawField(margin, y + rowH * 2, detailsW, "TRIP & DESTINATION", expeditionText);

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
        "ADDRESS & CITY",
        addressPlace
    );

    y += photoBoxH + 10; // y = 157mm

    // 3. DECLARATION & INDEMNITY CLAUSES (Balanced proximity: subheading->text 4.0mm, clause gap 5.5mm)
    drawMonochromeSectionHeading(
        doc,
        "3. SELF-DECLARATION, MISHAPPENING & NATURAL CALAMITY UNDERTAKING",
        margin,
        y,
        contentWidth
    );

    y += 6.5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.2);
    doc.setTextColor(0, 0, 0);
    const introText = `I, ${input.fullName} (Booking Ref: ${input.bookingId}), solemnly affirm and undertake as follows for "${input.tripTitle}":`;
    const introLines = doc.splitTextToSize(introText, contentWidth);
    doc.text(introLines, margin, y);
    y += introLines.length * 3.8 + 3.6;

    for (const clause of DECLARATION_CLAUSES) {
        if (y > 232) {
            doc.addPage();
            doc.setDrawColor(0, 0, 0);
            doc.setLineWidth(0.5);
            doc.line(margin, 14, margin + contentWidth, 14);
            y = 22;
        }

        // Subheading closer to its own body text (4.0mm) than spacing after previous clause (4.4mm)
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(0, 0, 0);
        doc.text(clause.title, margin, y);
        y += 4.0;

        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.6);
        doc.setTextColor(26, 26, 26);
        const lines = doc.splitTextToSize(clause.text, contentWidth);
        doc.text(lines, margin, y);
        y += lines.length * 3.5 + 4.4;
    }

    // 4. TRAVELER SIGNATURE (Parent signature removed; high-quality PNG signature embedded when uploaded)
    if (y > 236) {
        doc.addPage();
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.5);
        doc.line(margin, 14, margin + contentWidth, 14);
        y = 22;
    } else {
        y = Math.max(y + 5, 238);
    }

    drawMonochromeSectionHeading(
        doc,
        "4. TRAVELER SIGNATURE",
        margin,
        y,
        contentWidth
    );

    const sigBoxW = 86;
    const sigBoxH = 22;
    const sigBoxY = y + 5.5;
    const sigLineY = sigBoxY + sigBoxH + 1;

    if (signatureImg) {
        const fittedSig = fitIntoBox(
            signatureImg.width,
            signatureImg.height,
            margin,
            sigBoxY,
            sigBoxW,
            sigBoxH
        );
        doc.addImage(
            signatureImg.dataUrl,
            signatureImg.format,
            fittedSig.x,
            fittedSig.y,
            fittedSig.w,
            fittedSig.h
        );
    }

    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.35);
    doc.line(margin, sigLineY, margin + sigBoxW, sigLineY);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(0, 0, 0);
    doc.text("Traveler Signature", margin, sigLineY + 4.5);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.4);
    doc.setTextColor(38, 38, 38);
    doc.text(
        `Name: ${input.fullName}     •     Place: ${input.details?.place?.trim() || "______________"}     •     Date: ${issuedDate}`,
        margin,
        sigLineY + 9.2
    );

    // Plain Monochrome Instruction Line
    doc.setTextColor(64, 64, 64);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.8);
    doc.text(
        signatureImg
            ? "Mandatory self-declaration — review details and upload the final signed copy in My Trips on consoulindia.social."
            : "Mandatory self-declaration — upload your clear signature or print & sign in ink, then upload in My Trips on consoulindia.social.",
        pageWidth / 2,
        287,
        { align: "center" }
    );

    const filename = `CONSOUL-Declaration-${sanitizeFilename(input.fullName)}.pdf`;
    doc.save(filename);
}
