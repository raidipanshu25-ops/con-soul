"use client";
import { useProfile } from "@/frontend/features/dashboard/profile/useProfile";
import { ProfileForm } from "@/frontend/features/dashboard/profile/ProfileForm";

const imgbbApiKey = process.env.NEXT_PUBLIC_IMGBB_API_KEY!;

export default function Profile() {
  const {
    profile,
    setProfile,
    editMode,
    setEditMode,
    loading,
    submitting,
    handleChange,
    handlePhoneChange,
    handleAddPhone,
    handleRemovePhone,
    handlePhotoUpload,
    handleUpiQrUpload,
    handleSubmit,
  } = useProfile(imgbbApiKey);

  return (
    <ProfileForm
      profile={profile}
      setProfile={setProfile}
      editMode={editMode}
      setEditMode={setEditMode}
      loading={loading}
      submitting={submitting}
      handleChange={handleChange}
      handlePhoneChange={handlePhoneChange}
      handleAddPhone={handleAddPhone}
      handleRemovePhone={handleRemovePhone}
      handlePhotoUpload={handlePhotoUpload}
      handleUpiQrUpload={handleUpiQrUpload}
      handleSubmit={handleSubmit}
    />
  );
}
