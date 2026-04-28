import { createContext, useContext, useState, useEffect } from "react";
import api from "../api";

const AppContext = createContext(null);
const AUTH_STORAGE_KEY = "workshophub.auth";

const getSafeRole = (value) => (value ? value.toLowerCase() : "user");

const getStoredAuth = () => {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.currentUser) return null;
    return {
      currentUser: parsed.currentUser,
      role: getSafeRole(parsed.role || parsed.currentUser?.role),
      registrations: Array.isArray(parsed.registrations) ? parsed.registrations : [],
    };
  } catch {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    return null;
  }
};

export function AppProvider({ children }) {
  const storedAuth = getStoredAuth();

  const [currentUser, setCurrentUser]     = useState(storedAuth?.currentUser || null);
  const [role, setRole]                   = useState(storedAuth?.role || "user");
  const [registrations, setRegistrations] = useState(storedAuth?.registrations || []);
  const [workshops, setWorkshops]         = useState([]);
  const [toast, setToast]                 = useState(null);
  const [authError, setAuthError]         = useState(null);

  useEffect(() => {
    fetchWorkshops();
  }, []);

  const fetchWorkshops = async () => {
    try {
      const res = await api.get("/workshops");
      setWorkshops(res.data);
    } catch (err) {
      console.error("Failed to load workshops", err);
    }
  };

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3200);
  };

  const login = async (email, password) => {
    setAuthError(null);
    try {
      const res = await api.post("/auth/login", { email, password });
      const account = res.data;

      if (!account || !account.name) {
        setAuthError("Invalid email or password.");
        return false;
      }

      setCurrentUser(account);
      setRole(getSafeRole(account.role));
      setRegistrations(account.registeredWorkshops?.map(w => w.id) || []);

      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({
        currentUser: account,
        role: account.role,
        registrations: account.registeredWorkshops?.map(w => w.id) || []
      }));

      showToast(`Welcome back, ${account.name.split(" ")[0]}! 👋`);
      return true;
    } catch {
      setAuthError("Invalid email or password.");
      return false;
    }
  };

  const signup = async (name, email, password) => {
    setAuthError(null);

    if (password.length < 6) {
      setAuthError("Password must be at least 6 characters.");
      return false;
    }

    try {
      const res = await api.post("/auth/signup", { name, email, password });
      const account = res.data;

      setCurrentUser(account);
      setRole(getSafeRole(account.role));
      setRegistrations([]);

      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({
        currentUser: account,
        role: account.role,
        registrations: []
      }));

      showToast(`Account created! Welcome ${name.split(" ")[0]}! 🎉`);
      return true;
    } catch {
      setAuthError("An account with this email already exists.");
      return false;
    }
  };

  const logout = () => {
    setCurrentUser(null);
    setRole("user");
    setRegistrations([]);
    localStorage.removeItem(AUTH_STORAGE_KEY);
    delete api.defaults.headers.common.Authorization;
    showToast("You've been signed out.", "info");
  };

  const register = async (id) => {
    if (!currentUser) return;
    try {
      const res = await api.post(`/workshops/${id}/register?userId=${currentUser.id}`);
      const updated = res.data.registeredWorkshops.map(w => w.id);

      setRegistrations(updated);
      showToast("Successfully registered! 🎉");
      fetchWorkshops();
    } catch {
      showToast("Error registering", "error");
    }
  };

  const unregister = async (id) => {
    if (!currentUser) return;
    try {
      const res = await api.delete(`/workshops/${id}/register?userId=${currentUser.id}`);
      const updated = res.data.registeredWorkshops.map(w => w.id);

      setRegistrations(updated);
      showToast("Registration cancelled.", "info");
      fetchWorkshops();
    } catch {
      showToast("Error cancelling", "error");
    }
  };

  const createWorkshop = async (data) => {
    try {
      await api.post("/workshops", data);
      showToast("Workshop created 🚀");
      fetchWorkshops();
      return true;
    } catch {
      showToast("Failed to create", "error");
      return false;
    }
  };

  const updateWorkshop = async (id, data) => {
    try {
      await api.put(`/workshops/${id}`, data);
      showToast("Workshop updated ✨");
      fetchWorkshops();
      return true;
    } catch {
      showToast("Failed to update", "error");
      return false;
    }
  };

  const deleteWorkshop = async (id) => {
    if (!window.confirm("Delete this workshop?")) return false;
    try {
      await api.delete(`/workshops/${id}`);
      showToast("Deleted", "info");
      fetchWorkshops();
      return true;
    } catch {
      showToast("Failed to delete", "error");
      return false;
    }
  };

  const updateProfile = async (id, data) => {
    try {
      const res = await api.put(`/users/${id}`, data);
      const updated = res.data;

      setCurrentUser(updated);
      setRole(getSafeRole(updated.role));

      showToast("Profile updated 🎨");
      return true;
    } catch {
      showToast("Failed to update", "error");
      return false;
    }
  };

  const uploadMaterial = async (id, file) => {
    try {
      const form = new FormData();
      form.append("file", file);

      await api.post(`/workshops/${id}/materials`, form, {
        headers: { "Content-Type": "multipart/form-data" }
      });

      fetchWorkshops();
      showToast("Uploaded ☁️");
      return true;
    } catch {
      showToast("Upload failed", "error");
      return false;
    }
  };

  const removeMaterial = async (id, name) => {
    try {
      await api.delete(`/workshops/${id}/materials/${name}`);
      fetchWorkshops();
      showToast("Removed 🗑️");
      return true;
    } catch {
      showToast("Failed to remove", "error");
      return false;
    }
  };

  const isRegistered = (id) => registrations.includes(id);

  return (
    <AppContext.Provider value={{
      currentUser, login, signup, logout, authError, setAuthError,
      role, setRole,
      workshops,
      createWorkshop, updateWorkshop, deleteWorkshop, updateProfile,
      uploadMaterial, removeMaterial,
      registrations, register, unregister, isRegistered,
      toast, showToast,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
};
