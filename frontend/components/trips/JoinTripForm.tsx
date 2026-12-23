"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/frontend/components/ui/button";
import { Input } from "@/frontend/components/ui/input";
import { Label } from "@/frontend/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/frontend/components/ui/card";
import { toast } from "@/frontend/hooks/use-toast";
import { Loader2, Upload, X, CreditCard, Shield, CheckCircle2, IndianRupee, ShieldAlert } from "lucide-react";
import { uploadImageToImgBB } from "@/frontend/lib/imgbb";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/frontend/components/ui/select";

interface JoinTripFormProps {
    tripId: string;
    tripTitle: string;
    tripPrice: number;
    userEmail?: string;
    mode?: string; // "bus" or "train"
    price_3ac?: number;
    price_sleeper?: number;
    registrationAmount?: number;
}

declare global {
    interface Window {
        Razorpay: any;
    }
}

export default function JoinTripForm({
    tripId,
    tripTitle,
    tripPrice,
    userEmail = "",
    mode,
    price_3ac,
    price_sleeper,
    registrationAmount,
}: JoinTripFormProps) {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [uploadingAadhaar, setUploadingAadhaar] = useState(false);
    const [paymentStep, setPaymentStep] = useState(false); // true = show payment confirmation

    const [formData, setFormData] = useState({
        fullName: "",
        aadhaarNo: "",
        mobileNo: "",
        email: userEmail,
        aadhaarImage: "",
        transportMode: mode === "train" ? "3ac" : "",
    });

    const [errors, setErrors] = useState<Record<string, string>>({});

    // Calculate total amount based on mode
    const getTotalAmount = (): number => {
        if (mode === "train") {
            if (formData.transportMode === "3ac" && price_3ac) {
                return price_3ac;
            } else if (formData.transportMode === "sleeper" && price_sleeper) {
                return price_sleeper;
            }
            return price_sleeper || tripPrice;
        }
        return tripPrice;
    };

    // Amount to charge now (registration or full)
    const getPayableAmount = (): number => {
        const total = getTotalAmount();
        if (registrationAmount && registrationAmount < total) {
            return registrationAmount;
        }
        return total;
    };

    const isPartialPayment = (): boolean => {
        const total = getTotalAmount();
        return !!(registrationAmount && registrationAmount < total);
    };

    // Load Razorpay script dynamically
    const loadRazorpayScript = (): Promise<boolean> => {
        return new Promise((resolve) => {
            if (window.Razorpay) {
                resolve(true);
                return;
            }
            const script = document.createElement("script");
            script.src = "https://checkout.razorpay.com/v1/checkout.js";
            script.onload = () => resolve(true);
            script.onerror = () => resolve(false);
            document.body.appendChild(script);
        });
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
        if (errors[name]) {
            setErrors((prev) => ({ ...prev, [name]: "" }));
        }
    };

    const handleTransportModeChange = (value: string) => {
        setFormData((prev) => ({ ...prev, transportMode: value }));
        if (errors.transportMode) {
            setErrors((prev) => ({ ...prev, transportMode: "" }));
        }
    };

    const validateForm = (): boolean => {
        const newErrors: Record<string, string> = {};

        if (!formData.fullName.trim()) {
            newErrors.fullName = "Full name is required";
        } else if (formData.fullName.trim().length < 3) {
            newErrors.fullName = "Name must be at least 3 characters";
        }

        if (!formData.email.trim()) {
            newErrors.email = "Email is required";
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
            newErrors.email = "Invalid email format";
        }

        if (!formData.mobileNo.trim()) {
            newErrors.mobileNo = "Mobile number is required";
        } else if (!/^\d{10}$/.test(formData.mobileNo)) {
            newErrors.mobileNo = "Mobile number must be exactly 10 digits";
        }

        if (!formData.aadhaarNo.trim()) {
            newErrors.aadhaarNo = "Aadhaar number is required";
        } else if (!/^\d{12}$/.test(formData.aadhaarNo)) {
            newErrors.aadhaarNo = "Aadhaar number must be exactly 12 digits";
        }

        if (mode === "train" && !formData.transportMode) {
            newErrors.transportMode = "Please select a travel class";
        }

        if (!formData.aadhaarImage) {
            newErrors.aadhaarImage = "Please upload Aadhaar card image";
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleImageUpload = async (
        e: React.ChangeEvent<HTMLInputElement>,
        setUploading: (val: boolean) => void
    ) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setUploading(true);
        try {
            const result = await uploadImageToImgBB(file);
            setFormData((prev) => ({ ...prev, aadhaarImage: result.url }));
            if (errors.aadhaarImage) {
                setErrors((prev) => ({ ...prev, aadhaarImage: "" }));
            }
            toast({
                title: "Image Uploaded",
                description: "Aadhaar card uploaded successfully",
            });
        } catch (error) {
            toast({
                title: "Upload Failed",
                description: "Failed to upload image. Please try again.",
                variant: "destructive",
            });
        } finally {
            setUploading(false);
        }
    };

    const removeImage = () => {
        setFormData((prev) => ({ ...prev, aadhaarImage: "" }));
    };

    const handleProceedToPayment = async () => {
        if (!validateForm()) {
            toast({
                title: "Validation Failed",
                description: "Please fix the errors in the form",
                variant: "destructive",
            });
            return;
        }
        setPaymentStep(true);
    };

    const handleRazorpayPayment = async () => {
        setLoading(true);

        try {
            // Load Razorpay script
            const loaded = await loadRazorpayScript();
            if (!loaded) {
                throw new Error("Razorpay SDK failed to load. Check your internet connection.");
            }

            const totalAmount = getTotalAmount();
            const payableAmount = getPayableAmount();

            // Step 1: Create Razorpay order on backend (amount is calculated server-side)
            const orderRes = await fetch("/api/razorpay/order", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    tripId,
                    ...(mode === "train" && formData.transportMode
                        ? { transportMode: formData.transportMode }
                        : {}),
                }),
            });

            const orderData = await orderRes.json();

            if (!orderRes.ok) {
                throw new Error(orderData.error || "Failed to create payment order");
            }

            // Step 2: Open Razorpay checkout
            await new Promise<void>((resolve, reject) => {
                const options = {
                    key: orderData.keyId,
                    amount: orderData.amount,
                    currency: orderData.currency,
                    name: "CONSOUL INDIA",
                    description: `Booking for ${tripTitle}`,
                    order_id: orderData.orderId,
                    prefill: {
                        name: formData.fullName,
                        email: formData.email,
                        contact: formData.mobileNo,
                    },
                    config: {
                        display: {
                            blocks: {
                                utib: {
                                    name: "UPI",
                                    instruments: [
                                        { method: "upi" },
                                    ],
                                },
                                other: {
                                    name: "Other Payment Methods",
                                    instruments: [
                                        { method: "card" },
                                        { method: "netbanking" },
                                        { method: "wallet" },
                                    ],
                                },
                            },
                            sequence: ["block.utib", "block.other"],
                            preferences: {
                                show_default_blocks: false,
                            },
                        },
                    },
                    theme: {
                        color: "#D4AF37",
                    },
                    handler: async (response: {
                        razorpay_payment_id: string;
                        razorpay_order_id: string;
                        razorpay_signature: string;
                    }) => {
                        try {
                            // Step 3: Verify payment and create booking
                            const { transportMode, ...restFormData } = formData;

                            const bookingPayload: any = {
                                tripId,
                                ...restFormData,
                                amount: totalAmount,
                                amountPaid: payableAmount,
                                razorpayPaymentId: response.razorpay_payment_id,
                                razorpayOrderId: response.razorpay_order_id,
                                razorpaySignature: response.razorpay_signature,
                            };

                            if (mode === "train" && transportMode) {
                                bookingPayload.transportMode = transportMode;
                            }

                            const bookingRes = await fetch("/api/bookings", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify(bookingPayload),
                            });

                            const bookingData = await bookingRes.json();

                            if (!bookingRes.ok) {
                                throw new Error(bookingData.error || "Failed to create booking");
                            }

                            toast({
                                title: "🎉 Booking Confirmed!",
                                description: `Payment successful! Booking ID: ${bookingData.id}`,
                            });

                            resolve();
                            router.push("/my-trips");
                        } catch (err) {
                            reject(err);
                        }
                    },
                    modal: {
                        ondismiss: () => {
                            reject(new Error("Payment cancelled by user"));
                        },
                    },
                };

                const rzp = new window.Razorpay(options);
                rzp.on("payment.failed", (response: any) => {
                    reject(new Error(response.error?.description || "Payment failed"));
                });
                rzp.open();
            });
        } catch (error) {
            const errMsg = error instanceof Error ? error.message : "Something went wrong";
            if (errMsg !== "Payment cancelled by user") {
                toast({
                    title: "Payment Failed",
                    description: errMsg,
                    variant: "destructive",
                });
            } else {
                toast({
                    title: "Payment Cancelled",
                    description: "You cancelled the payment. Your booking was not created.",
                });
            }
            setPaymentStep(false);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Form Section */}
            <div className="space-y-6">
                <Card className="bg-[var(--color-canvas-raised)] border border-[var(--color-border-subtle)] shadow-sm">
                    <CardHeader>
                        <CardTitle className="text-xl font-bold uppercase tracking-tight text-[var(--color-ink)]">Personal Details</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div>
                            <Label htmlFor="fullName" className="text-xs font-bold uppercase tracking-wider text-[var(--color-ink-muted)]">Full Name</Label>
                            <Input
                                id="fullName"
                                name="fullName"
                                value={formData.fullName}
                                onChange={handleInputChange}
                                className={`bg-[var(--color-canvas)] border border-[var(--color-border-subtle)] text-[var(--color-ink)] placeholder:text-[var(--color-ink-faint)] focus:border-orange-500 mt-1 ${errors.fullName ? 'border-red-500' : ''}`}
                                placeholder="As per Aadhaar"
                                required
                                disabled={paymentStep}
                            />
                            {errors.fullName && (
                                <p className="text-red-500 text-sm mt-1">{errors.fullName}</p>
                            )}
                        </div>

                        <div>
                            <Label htmlFor="email" className="text-xs font-bold uppercase tracking-wider text-[var(--color-ink-muted)]">Email</Label>
                            <Input
                                id="email"
                                name="email"
                                type="email"
                                value={formData.email}
                                onChange={handleInputChange}
                                className={`bg-[var(--color-canvas)] border border-[var(--color-border-subtle)] text-[var(--color-ink)] placeholder:text-[var(--color-ink-faint)] focus:border-orange-500 mt-1 ${errors.email ? 'border-red-500' : ''}`}
                                required
                                disabled={paymentStep}
                            />
                            {errors.email && (
                                <p className="text-red-500 text-sm mt-1">{errors.email}</p>
                            )}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <Label htmlFor="mobileNo" className="text-xs font-bold uppercase tracking-wider text-[var(--color-ink-muted)]">Mobile Number</Label>
                                <Input
                                    id="mobileNo"
                                    name="mobileNo"
                                    value={formData.mobileNo}
                                    onChange={handleInputChange}
                                    className={`bg-[var(--color-canvas)] border border-[var(--color-border-subtle)] text-[var(--color-ink)] placeholder:text-[var(--color-ink-faint)] focus:border-orange-500 mt-1 ${errors.mobileNo ? 'border-red-500' : ''}`}
                                    placeholder="10 digits"
                                    pattern="\d{10}"
                                    required
                                    disabled={paymentStep}
                                />
                                {errors.mobileNo && (
                                    <p className="text-red-500 text-sm mt-1">{errors.mobileNo}</p>
                                )}
                            </div>
                            <div>
                                <Label htmlFor="aadhaarNo" className="text-xs font-bold uppercase tracking-wider text-[var(--color-ink-muted)]">Aadhaar Number</Label>
                                <Input
                                    id="aadhaarNo"
                                    name="aadhaarNo"
                                    value={formData.aadhaarNo}
                                    onChange={handleInputChange}
                                    className={`bg-[var(--color-canvas)] border border-[var(--color-border-subtle)] text-[var(--color-ink)] placeholder:text-[var(--color-ink-faint)] focus:border-orange-500 mt-1 ${errors.aadhaarNo ? 'border-red-500' : ''}`}
                                    placeholder="12 digits"
                                    pattern="\d{12}"
                                    required
                                    disabled={paymentStep}
                                />
                                {errors.aadhaarNo && (
                                    <p className="text-red-500 text-sm mt-1">{errors.aadhaarNo}</p>
                                )}
                            </div>
                        </div>

                        {/* Transport Mode Dropdown - Only for Train */}
                        {mode === "train" && (
                            <div>
                                <Label htmlFor="transportMode" className="text-xs font-bold uppercase tracking-wider text-[var(--color-ink-muted)]">Travel Class</Label>
                                <Select
                                    value={formData.transportMode}
                                    onValueChange={handleTransportModeChange}
                                    disabled={paymentStep}
                                >
                                    <SelectTrigger className={`bg-[var(--color-canvas)] border border-[var(--color-border-subtle)] text-[var(--color-ink)] mt-1 ${errors.transportMode ? 'border-red-500' : ''}`}>
                                        <SelectValue placeholder="Select travel class" />
                                    </SelectTrigger>
                                    <SelectContent className="bg-[var(--color-canvas-raised)] border border-[var(--color-border-subtle)] text-[var(--color-ink)]">
                                        <SelectItem value="3ac" className="text-[var(--color-ink)] hover:bg-[var(--color-border-subtle)]">
                                            3AC {price_3ac && `- ₹${price_3ac.toLocaleString()}`}
                                        </SelectItem>
                                        <SelectItem value="sleeper" className="text-[var(--color-ink)] hover:bg-[var(--color-border-subtle)]">
                                            Sleeper {price_sleeper && `- ₹${price_sleeper.toLocaleString()}`}
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                                {errors.transportMode && (
                                    <p className="text-red-500 text-sm mt-1">{errors.transportMode}</p>
                                )}
                            </div>
                        )}

                        <div>
                            <Label className="text-xs font-bold uppercase tracking-wider text-[var(--color-ink-muted)]">Upload Aadhaar Card</Label>
                            {errors.aadhaarImage && (
                                <p className="text-red-500 text-sm mt-1">{errors.aadhaarImage}</p>
                            )}
                            <div className="mt-2">
                                {formData.aadhaarImage ? (
                                    <div className="relative group w-full h-48 bg-[var(--color-canvas)] rounded-lg border border-[var(--color-border-subtle)] overflow-hidden">
                                        <img
                                            src={formData.aadhaarImage}
                                            alt="Aadhaar"
                                            className="w-full h-full object-contain"
                                        />
                                        {!paymentStep && (
                                            <Button
                                                type="button"
                                                variant="destructive"
                                                size="sm"
                                                onClick={removeImage}
                                                className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"
                                            >
                                                <X className="h-4 w-4" />
                                            </Button>
                                        )}
                                    </div>
                                ) : (
                                    <div className="relative">
                                        <input
                                            type="file"
                                            accept="image/*"
                                            onChange={(e) => handleImageUpload(e, setUploadingAadhaar)}
                                            disabled={uploadingAadhaar || paymentStep}
                                            className="hidden"
                                            id="aadhaar-upload"
                                        />
                                        <label
                                            htmlFor="aadhaar-upload"
                                            className={`flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-[var(--color-border-subtle)] hover:border-orange-500 rounded-lg cursor-pointer bg-[var(--color-canvas)] transition-colors ${uploadingAadhaar ? 'opacity-50' : ''}`}
                                        >
                                            {uploadingAadhaar ? (
                                                <Loader2 className="h-8 w-8 text-orange-500 animate-spin" />
                                            ) : (
                                                <>
                                                    <Upload className="h-8 w-8 text-[var(--color-ink-faint)] mb-2" />
                                                    <span className="text-sm font-medium text-[var(--color-ink-muted)]">Click to upload Aadhaar</span>
                                                </>
                                            )}
                                        </label>
                                    </div>
                                )}
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Payment Section */}
            <div className="space-y-6">
                <Card className="bg-[var(--color-canvas-raised)] border border-[var(--color-border-subtle)] shadow-sm">
                    <CardHeader>
                        <CardTitle className="text-xl font-bold uppercase tracking-tight text-[var(--color-ink)] flex items-center gap-2">
                            <CreditCard className="h-5 w-5 text-orange-500" />
                            Payment Summary
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        {/* Amount Display */}
                        <div className="bg-orange-500/10 p-6 rounded-xl border border-orange-500/25 text-center">
                            {isPartialPayment() ? (
                                <>
                                    <p className="text-[var(--color-ink-faint)] mb-1 text-xs uppercase tracking-wider font-semibold">Total Trip Price</p>
                                    <p className="text-2xl font-semibold text-[var(--color-ink-muted)] line-through mb-3">₹{getTotalAmount().toLocaleString()}</p>
                                    <p className="text-orange-500 mb-2 text-xs uppercase tracking-wider font-bold">Pay Now — Registration Token</p>
                                    <div className="flex items-center justify-center gap-1">
                                        <IndianRupee className="h-8 w-8 text-[var(--color-ink)]" />
                                        <p className="text-5xl font-black text-[var(--color-ink)]">{getPayableAmount().toLocaleString()}</p>
                                    </div>
                                    <div className="mt-3 p-2 bg-emerald-500/10 border border-emerald-500/20 rounded-lg">
                                        <p className="text-emerald-600 dark:text-emerald-400 text-xs font-semibold">Remaining ₹{(getTotalAmount() - getPayableAmount()).toLocaleString()} payable 15 days before departure from My Trips</p>
                                    </div>
                                </>
                            ) : (
                                <>
                                    <p className="text-[var(--color-ink-faint)] mb-2 text-xs uppercase tracking-wider font-semibold">Total Amount to Pay</p>
                                    <div className="flex items-center justify-center gap-1">
                                        <IndianRupee className="h-8 w-8 text-[var(--color-ink)]" />
                                        <p className="text-5xl font-black text-[var(--color-ink)]">{getTotalAmount().toLocaleString()}</p>
                                    </div>
                                </>
                            )}
                            {mode === "train" && formData.transportMode && (
                                <p className="text-xs font-semibold text-[var(--color-ink-muted)] mt-2">
                                    ({formData.transportMode === "3ac" ? "3AC" : "Sleeper"} Class)
                                </p>
                            )}
                        </div>

                        {/* Payment Info */}
                        <div className="space-y-3">
                            <div className="flex items-center gap-3 p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg">
                                <Shield className="h-5 w-5 text-blue-500 flex-shrink-0" />
                                <div>
                                    <p className="text-sm font-semibold text-[var(--color-ink)]">Secure Payment via Razorpay</p>
                                    <p className="text-xs text-[var(--color-ink-muted)]">Your payment is protected by 256-bit SSL encryption</p>
                                </div>
                            </div>

                            <div className="space-y-2 text-sm">
                                <div className="flex items-center gap-2 text-[var(--color-ink-muted)]">
                                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                                    <span>UPI, Net Banking, Credit/Debit Cards accepted</span>
                                </div>
                                <div className="flex items-center gap-2 text-[var(--color-ink-muted)]">
                                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                                    <span>Instant payment confirmation & receipt</span>
                                </div>
                                <div className="flex items-center gap-2 text-[var(--color-ink-muted)]">
                                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                                    <span>Booking ID sent to your email</span>
                                </div>
                            </div>

                            {/* Refund Policy Box */}
                            <div className="p-3.5 bg-amber-500/10 border border-amber-500/30 rounded-xl space-y-1">
                                <div className="flex items-center gap-2 text-amber-500 font-semibold text-xs uppercase tracking-wide">
                                    <ShieldAlert className="h-4 w-4" />
                                    Refund Policy Notice
                                </div>
                                <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed">
                                    Cancellations between <strong className="text-[var(--color-ink)] font-semibold">15 to 10 days</strong> prior to departure receive only <strong className="text-[var(--color-ink)] font-semibold">10% refund</strong> of registration fee. Cancellations <strong className="text-[var(--color-ink)] font-semibold">less than 10 days</strong> are strictly non-refundable.
                                </p>
                                <div className="pt-1">
                                    <a href="/refund-policy" target="_blank" rel="noopener noreferrer" className="text-orange-500 text-[11px] hover:underline font-bold inline-block">
                                        Read complete cancellation policy →
                                    </a>
                                </div>
                            </div>
                        </div>

                        {/* Booking summary */}
                        <div className="bg-[var(--color-canvas)] rounded-xl border border-[var(--color-border-subtle)] p-4 space-y-2 text-sm">
                            <p className="text-xs uppercase tracking-wider font-semibold text-[var(--color-ink-faint)] mb-2">Booking for: <span className="text-[var(--color-ink)] font-bold">{tripTitle}</span></p>
                            {formData.fullName && (
                                <div className="flex justify-between text-xs">
                                    <span className="text-[var(--color-ink-muted)]">Name</span>
                                    <span className="text-[var(--color-ink)] font-semibold">{formData.fullName}</span>
                                </div>
                            )}
                            {formData.email && (
                                <div className="flex justify-between text-xs">
                                    <span className="text-[var(--color-ink-muted)]">Email</span>
                                    <span className="text-[var(--color-ink)] font-semibold">{formData.email}</span>
                                </div>
                            )}
                            {formData.mobileNo && (
                                <div className="flex justify-between text-xs">
                                    <span className="text-[var(--color-ink-muted)]">Mobile</span>
                                    <span className="text-[var(--color-ink)] font-semibold">{formData.mobileNo}</span>
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Action Buttons */}
            <div className="lg:col-span-2 flex justify-end gap-4">
                {paymentStep ? (
                    <>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setPaymentStep(false)}
                            disabled={loading}
                            className="border-[var(--color-border-subtle)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] rounded-full px-6"
                        >
                            Edit Details
                        </Button>
                        <Button
                            onClick={handleRazorpayPayment}
                            disabled={loading}
                            className="bg-orange-500 hover:bg-orange-600 text-white font-bold text-base px-8 py-6 rounded-full shadow-lg shadow-orange-500/25 transition-all"
                        >
                            {loading ? (
                                <>
                                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                                    Processing Payment...
                                </>
                            ) : (
                                <>
                                    <CreditCard className="mr-2 h-5 w-5" />
                                    Pay ₹{getPayableAmount().toLocaleString()}
                                    {isPartialPayment() && <span className="ml-1 text-sm font-normal">(Registration)</span>}
                                </>
                            )}
                        </Button>
                    </>
                ) : (
                    <Button
                        onClick={handleProceedToPayment}
                        disabled={uploadingAadhaar}
                        className="bg-orange-500 hover:bg-orange-600 text-white font-bold text-base px-8 py-6 rounded-full shadow-lg shadow-orange-500/25 transition-all w-full md:w-auto"
                    >
                        {uploadingAadhaar ? (
                            <>
                                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                                Uploading...
                            </>
                        ) : (
                            "Proceed to Payment"
                        )}
                    </Button>
                )}
            </div>
        </div>
    );
}
