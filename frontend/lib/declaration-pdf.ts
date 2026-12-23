import { jsPDF } from "jspdf";
import { DECLARATION_CLAUSES, type DeclarationDetails } from "@/frontend/lib/declaration";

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
    options?: { circularLogoCrop?: boolean; losslessPng?: boolean; jpegQuality?: number; maxPngBytes?: number }
): Promise<LoadedImage | null> {
    const circularLogoCrop = Boolean(options?.circularLogoCrop);
    const losslessPng = Boolean(options?.losslessPng);
    const jpegQuality = options?.jpegQuality ?? 0.92;
    const maxPngBytes = options?.maxPngBytes ?? 700_000;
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
                const pngUrl = canvas.toDataURL("image/png");
                // Estimate raw PNG byte size; keep PNG when compact, otherwise high-quality JPEG so PDF stays well under server limits
                const approxBytes = Math.round((pngUrl.length * 3) / 4);
                if (approxBytes <= maxPngBytes) {
                    return {
                        dataUrl: pngUrl,
                        format: "PNG",
                        width: targetWidth,
                        height: targetHeight,
                    };
                }
                return {
                    dataUrl: canvas.toDataURL("image/jpeg", 0.92),
                    format: "JPEG",
                    width: targetWidth,
                    height: targetHeight,
                };
            }

            return {
                dataUrl: canvas.toDataURL("image/jpeg", jpegQuality),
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
 * Build the official single-page A4 Declaration jsPDF document and filename.
 * Shared by both traveler download and automatic PDF submission to admin.
 */
async function buildDeclarationPdfDoc(
    input: DeclarationPdfInput,
    qualityPreset: "high" | "compact" = "high"
): Promise<{ doc: jsPDF; filename: string }> {
    const assetBase = `/api/bookings/${encodeURIComponent(input.bookingId)}/declaration-assets`;
    const isCompact = qualityPreset === "compact";
    const cardMax = isCompact ? 1050 : 1400;
    const photoMax = isCompact ? 800 : 1100;
    const sigMax = isCompact ? 1200 : 1600;
    const jpgQ = isCompact ? 0.78 : 0.88;

    const [logoImg, frontImg, backImg, photoImg, signatureImg] = await Promise.all([
        fetchImageDataUrl("/images/logo.png", 320, { circularLogoCrop: true }),
        input.hasAadhaarFront
            ? fetchImageDataUrl(`${assetBase}?asset=front`, cardMax, { jpegQuality: jpgQ })
            : Promise.resolve(null),
        input.hasAadhaarBack
            ? fetchImageDataUrl(`${assetBase}?asset=back`, cardMax, { jpegQuality: jpgQ })
            : Promise.resolve(null),
        input.hasPassportPhoto
            ? fetchImageDataUrl(`${assetBase}?asset=photo`, photoMax, { jpegQuality: jpgQ })
            : Promise.resolve(null),
        input.hasSignature
            ? fetchImageDataUrl(`${assetBase}?asset=signature`, sigMax, {
                  losslessPng: !isCompact,
                  jpegQuality: 0.9,
                  maxPngBytes: 600_000,
              })
            : Promise.resolve(null),
    ]);

    const doc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
    });

    const pageWidth = 210;
    const margin = 14;
    const contentWidth = pageWidth - margin * 2; // 182mm

    // Website Header Brand Lockup: Circular Logo + CONSOUL INDIA (clean monochrome letterhead)
    if (logoImg) {
        doc.addImage(logoImg.dataUrl, logoImg.format, margin, 10, 11, 11);
    }

    const brandX = logoImg ? margin + 14 : margin;
    doc.setTextColor(0, 0, 0);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14.5);
    doc.text("CONSOUL INDIA", brandX, 17.2);

    // Minimal Right Header: Reference Metadata Only
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(50, 50, 50);
    const issuedDate = new Date().toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
    doc.text(`Booking ID: ${input.bookingId}   |   Date: ${issuedDate}`, margin + contentWidth, 14.4, {
        align: "right",
    });
    if (input.tripDates) {
        doc.text(`Trip Dates: ${input.tripDates}`, margin + contentWidth, 18.7, {
            align: "right",
        });
    }

    // Crisp monochrome header separator
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.45);
    doc.line(margin, 23.5, margin + contentWidth, 23.5);

    // Centered Title right below the black border line (official declaration format)
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(0, 0, 0);
    doc.text("TRAVELLER SELF-DECLARATION FORM", pageWidth / 2, 31, {
        align: "center",
    });

    // 1. TOP SECTION — AADHAAR CARD FIRST
    let y = 39;
    drawMonochromeSectionHeading(
        doc,
        "1. IDENTITY VERIFICATION (AADHAAR CARD)",
        margin,
        y,
        contentWidth,
        `Aadhaar No: ${formatAadhaarDisplay(input.aadhaarNo)}`
    );

    y += 5.5;
    const cardGap = 7;
    const cardW = (contentWidth - cardGap) / 2; // 87.5mm
    const cardH = 35;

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
        doc.setFontSize(6.6);
        doc.setTextColor(0, 0, 0);
        doc.text(side.label, side.x + 3, y + 4.2);

        if (side.img) {
            const fitted = fitIntoBox(
                side.img.width,
                side.img.height,
                side.x + 3,
                y + 6.2,
                cardW - 6,
                cardH - 8.5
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

    y += cardH + 7.5; // y = 87mm

    // 2. TRAVELLER DETAILS & PASSPORT PHOTOGRAPH
    drawMonochromeSectionHeading(
        doc,
        "2. TRAVELLER DETAILS & PHOTOGRAPH",
        margin,
        y,
        contentWidth
    );

    y += 5.5; // y = 92.5mm
    const photoBoxW = 34;
    const photoBoxH = 42;
    const detailsW = contentWidth - photoBoxW - 9; // 139mm
    const photoX = margin + detailsW + 9;

    // Clean Black Bordered Passport Photo Box
    doc.setDrawColor(0, 0, 0);
    doc.setFillColor(255, 255, 255);
    doc.setLineWidth(0.3);
    doc.rect(photoX, y, photoBoxW, photoBoxH, "FD");

    if (photoImg) {
        const fitted = fitIntoBox(
            photoImg.width,
            photoImg.height,
            photoX + 2,
            y + 2,
            photoBoxW - 4,
            photoBoxH - 8
        );
        doc.addImage(photoImg.dataUrl, photoImg.format, fitted.x, fitted.y, fitted.w, fitted.h);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(5.8);
        doc.setTextColor(0, 0, 0);
        doc.text("PASSPORT PHOTO", photoX + photoBoxW / 2, y + photoBoxH - 2.1, {
            align: "center",
        });
    } else {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(6.6);
        doc.setTextColor(0, 0, 0);
        doc.text("AFFIX PASSPORT", photoX + photoBoxW / 2, y + 18.5, { align: "center" });
        doc.text("PHOTOGRAPH", photoX + photoBoxW / 2, y + 22.5, { align: "center" });
        doc.setFont("helvetica", "normal");
        doc.setFontSize(6);
        doc.setTextColor(64, 64, 64);
        doc.text("(3.5 cm x 4.5 cm)", photoX + photoBoxW / 2, y + 26.8, { align: "center" });
    }

    // Monochrome Horizontal-Rule Field Rows (4 rows x 10.5mm = 42mm)
    const rowH = 10.5;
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
        doc.setFontSize(6.2);
        doc.setTextColor(70, 70, 70);
        doc.text(label, fx, fy + 3.2);

        if (value && value.trim()) {
            doc.setFont("helvetica", "normal");
            doc.setFontSize(8.2);
            doc.setTextColor(0, 0, 0);
            const singleLine = doc.splitTextToSize(value.trim(), fw - 1)[0] || "";
            doc.text(singleLine, fx, fy + 7.4);
        } else {
            doc.setDrawColor(163, 163, 163);
            doc.setLineWidth(0.2);
            doc.line(fx, fy + 7.8, fx + fw - 4, fy + 7.8);
        }

        doc.setDrawColor(212, 212, 212);
        doc.setLineWidth(0.2);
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

    y += photoBoxH + 8; // y = 142.5mm

    // 3. DECLARATION & INDEMNITY CLAUSES (compact legal typography — fits comfortably on Page 1)
    drawMonochromeSectionHeading(
        doc,
        "3. DECLARATION & UNDERTAKING",
        margin,
        y,
        contentWidth
    );

    y += 5.5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.8);
    doc.setTextColor(0, 0, 0);
    const introText = `I, ${input.fullName} (Booking ID: ${input.bookingId}), hereby solemnly declare and undertake as follows for "${input.tripTitle}":`;
    const introLines = doc.splitTextToSize(introText, contentWidth);
    doc.text(introLines, margin, y);
    y += introLines.length * 3.4 + 2.8;

    for (const clause of DECLARATION_CLAUSES) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.6);
        doc.setTextColor(0, 0, 0);
        doc.text(clause.title, margin, y);
        y += 3.4;

        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.2);
        doc.setTextColor(28, 28, 28);
        const lines = doc.splitTextToSize(clause.text, contentWidth);
        doc.text(lines, margin, y);
        y += lines.length * 3.15 + 3.4;
    }

    // Official closing block (single page — no extra section heading, no border lines, no "Traveler Signature" caption)
    const closingY = Math.max(y + 8, 238);

    // Left metadata block: Place, Date, Name
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(0, 0, 0);
    doc.text("Place:", margin, closingY + 6);
    doc.text("Date:", margin, closingY + 11.8);
    doc.text("Name:", margin, closingY + 17.6);

    doc.setFont("helvetica", "normal");
    doc.setTextColor(25, 25, 25);
    doc.text(input.details?.place?.trim() || "—", margin + 13, closingY + 6);
    doc.text(issuedDate, margin + 13, closingY + 11.8);
    doc.text(input.fullName, margin + 13, closingY + 17.6);

    // Right signature image ONLY when uploaded — no border box, no underline, no label text
    if (signatureImg) {
        const sigBoxW = 62;
        const sigBoxH = 22;
        const sigBoxX = margin + contentWidth - sigBoxW;
        const fittedSig = fitIntoBox(
            signatureImg.width,
            signatureImg.height,
            sigBoxX,
            closingY,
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

    // Subtle monochrome official footer at bottom of Page 1
    doc.setDrawColor(215, 215, 215);
    doc.setLineWidth(0.2);
    doc.line(margin, 280, margin + contentWidth, 280);

    doc.setTextColor(90, 90, 90);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.8);
    doc.text(
        `Official digital self-declaration generated via consoulindia.social  •  Booking ID: ${input.bookingId}`,
        pageWidth / 2,
        285,
        { align: "center" }
    );

    const filename = `CONSOUL-Declaration-${sanitizeFilename(input.fullName)}.pdf`;
    return { doc, filename };
}

/**
 * Generates the official single-page declaration PDF as a Blob for saving to the admin portal.
 * Automatically retries with compact image compression if the initial PDF exceeds 3.2 MB.
 */
export async function generateDeclarationPdfBlob(
    input: DeclarationPdfInput
): Promise<{ blob: Blob; filename: string }> {
    let { doc, filename } = await buildDeclarationPdfDoc(input, "high");
    let blob = doc.output("blob");
    if (blob.size > 3.2 * 1024 * 1024) {
        ({ doc, filename } = await buildDeclarationPdfDoc(input, "compact"));
        blob = doc.output("blob");
    }
    return { blob, filename };
}

/**
 * Generate and trigger a browser download of the strictly monochrome A4 Self-Declaration PDF.
 */
export async function downloadDeclarationPdf(
    input: DeclarationPdfInput
): Promise<void> {
    const { doc, filename } = await buildDeclarationPdfDoc(input, "high");
    doc.save(filename);
}
