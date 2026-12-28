/**
 * Backend configuration. The prototype ships with the mock API (`./api.ts`).
 * To integrate the Spring Boot REST API, implement the same function signatures in
 * `./http.ts` (see README) and switch VITE_API_MODE to "http".
 */
export const API_MODE = (import.meta.env.VITE_API_MODE as string | undefined) ?? 'mock'
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:8080/api'
export const DATABASE_STORAGE = import.meta.env.MODE === 'postgres'
export const DEV_TOOLS = (import.meta.env.VITE_ENABLE_DEV_TOOLS as string | undefined) === 'true'

/** Endpoint map — integration points for the Spring Boot backend. */
export const ENDPOINTS = {
  login: 'POST /auth/login',
  registerSociety: 'POST /societies/register',
  verifySociety: 'POST /admin/societies/{id}/review',
  submitRequest: 'POST /event-requests/{id}/submit',
  decide: 'POST /event-requests/{id}/decision',
  venueAvailability: 'GET /venues/{id}/availability',
  reserveVenue: 'POST /venues/{id}/reservations',
  publishEvent: 'POST /events/{requestId}/publish',
  notifications: 'GET /notifications',
  reports: 'GET /reports/{name}',
} as const
