
import api from "./api";

// Get logged-in user's profile
export async function getProfile() {
  try {
    const response = await api.get("/profile");
    return response.data.profile;
  } catch (error) {
    throw new Error(
      error.response?.data?.error || "Unable to load profile."
    );
  }
}

// Update profile details
export async function updateProfile(profileData) {
  try {
    const response = await api.put("/profile", profileData);
    return response.data.profile;
  } catch (error) {
    throw new Error(
      error.response?.data?.error || "Unable to update profile."
    );
  }
}

// Upload profile photo
export async function uploadAvatar(file) {
  try {
    const formData = new FormData();
    formData.append("avatar", file);

    const response = await api.post("/profile/avatar", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });

    return response.data.profile;
  } catch (error) {
    throw new Error(
      error.response?.data?.error || "Unable to upload profile photo."
    );
  }
}
