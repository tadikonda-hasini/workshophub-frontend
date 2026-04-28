<<<<<<< HEAD
import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:8080/api"
});

export const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8080/api";
=======
import axios from "axios";

const api = axios.create({
  baseURL: "http://localhost:8080/api"
});

>>>>>>> 3817212 (Workshophub project frontend)
export default api;