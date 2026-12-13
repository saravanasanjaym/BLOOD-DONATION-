import axios from "axios";

const baseURL = (
  process.env.REACT_APP_API_URL ||
  (process.env.NODE_ENV === "development" ? "http://localhost:5000" : "")
).replace(/\/+$/, "");

const api = axios.create({
  baseURL,
  timeout: 25000
});

export default api;
